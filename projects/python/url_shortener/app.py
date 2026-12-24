"""A URL shortener. CLICKS and CACHE switch between the first version and the better one."""
import asyncio
import os
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone

import asyncpg
import redis.asyncio as redis
from fastapi import FastAPI, HTTPException
from fastapi.responses import RedirectResponse
from pydantic import AwareDatetime, BaseModel, Field, HttpUrl

from lab import DATABASE_URL, connect_redis
from url_shortener.codes import Numbers, code_for

CLICKS = os.getenv("CLICKS", "stream")  # "row" counts inside the redirect
CACHE = os.getenv("CACHE", "guarded")   # "off", "trusting" or "guarded"


@asynccontextmanager
async def lifespan(app: FastAPI):
    limit = 0.25 if CACHE == "guarded" else None
    app.state.cache = connect_redis(limit)
    async with asyncpg.create_pool(DATABASE_URL, min_size=10, max_size=10) as db:
        app.state.db, app.state.numbers = db, Numbers(db)
        yield
    await app.state.cache.aclose()


app = FastAPI(lifespan=lifespan)


#region guard
resting_until, failures = 0.0, 0


async def ask_redis(command):
    """Redis is a helper. After 5 failures in a row, carry on without it for 5 seconds."""
    global resting_until, failures
    if CACHE == "guarded" and time.monotonic() < resting_until:
        command.close()
        return None
    try:
        answer = await command
        failures = 0
        return answer
    except (redis.RedisError, OSError, asyncio.TimeoutError):
        failures += 1
        if failures >= 5:
            resting_until, failures = time.monotonic() + 5, 0
        return None
#endregion


@app.get("/health")
async def health():
    return "ok"


#region create
class NewLink(BaseModel):
    url: HttpUrl
    alias: str | None = Field(None, pattern=r"^[A-Za-z0-9_-]{3,32}$")
    expires_at: AwareDatetime | None = None


@app.post("/links", status_code=201)
async def create(link: NewLink):
    save = """INSERT INTO links (code, url, expires_at) VALUES ($1, $2, $3)
              ON CONFLICT DO NOTHING RETURNING code"""
    if link.alias in {"health", "docs", "redoc"}:
        raise HTTPException(409, "This name is taken")  # these pages belong to the server
    while True:
        code = link.alias or code_for(await app.state.numbers.take())
        if await app.state.db.fetchval(save, code, str(link.url), link.expires_at):
            await ask_redis(app.state.cache.delete(f"link:{code}"))  # forget an earlier "not found"
            return {"code": code}
        if link.alias:
            raise HTTPException(409, "This name is taken")
        # Somebody chose this code as an alias. Take the next number.
#endregion


#region redirect
@app.get("/{code}")
async def follow(code: str):
    url = await find(code)
    if not url:
        raise HTTPException(404, "No such link")
    await count(code)
    return RedirectResponse(url, 302, headers={"Cache-Control": "no-store"})


async def find(code: str) -> str | None:
    key = f"link:{code}"
    if CACHE != "off":
        known = await ask_redis(app.state.cache.get(key))
        if known is not None:
            return known or None  # an empty text means "we looked, and it does not exist"

    row = await app.state.db.fetchrow("SELECT url, expires_at FROM links WHERE code = $1", code)
    url, keep = (row["url"], 3600) if row else ("", 30)
    if row and row["expires_at"]:
        left = int((row["expires_at"] - datetime.now(timezone.utc)).total_seconds())
        url, keep = (url, min(keep, left)) if left > 0 else ("", 30)
    if CACHE != "off":
        await ask_redis(app.state.cache.set(key, url, ex=keep))
    return url or None
#endregion


#region count
async def count(code: str):
    if CLICKS == "row":  # the first version: one busy row for each link
        await app.state.db.execute(
            """INSERT INTO clicks VALUES ($1, date_trunc('minute', now()), 1)
               ON CONFLICT (code, minute) DO UPDATE SET total = clicks.total + 1""", code)
    else:                # the better one: leave a note, and let someone else add up
        await ask_redis(app.state.cache.xadd("clicks", {"code": code}, maxlen=1_000_000, approximate=True))
#endregion


@app.get("/links/{code}/stats")
async def stats(code: str):
    rows = await app.state.db.fetch("SELECT minute, total FROM clicks WHERE code = $1 ORDER BY minute DESC LIMIT 60", code)
    total = await app.state.db.fetchval("SELECT coalesce(sum(total), 0)::bigint FROM clicks WHERE code = $1", code)
    return {"code": code, "total": total, "minutes": [dict(r) for r in rows]}
