"""A news feed. MODE chooses who does the work: "pull" the reader, "mixed" mostly the writer."""
import os
from contextlib import asynccontextmanager

import asyncpg
from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field

from lab import DATABASE_URL, connect_redis
from news_feed import feeds

MODE = os.getenv("MODE", "mixed")
STAR_AT = int(os.getenv("STAR_AT", 10_000))  # followers that make somebody a star
PAGE = 20


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.cache = connect_redis()
    async with asyncpg.create_pool(DATABASE_URL, min_size=10, max_size=10) as db:
        app.state.db = db
        yield
    await app.state.cache.aclose()


app = FastAPI(lifespan=lifespan)


@app.get("/health")
async def health():
    return "ok"


@app.post("/users/{user}", status_code=201)
async def join(user: int):
    await app.state.db.execute("INSERT INTO users (id) VALUES ($1) ON CONFLICT DO NOTHING", user)
    return {"id": user}


#region follow
@app.put("/users/{reader}/follows/{author}")
async def follow(reader: int, author: int):
    try:
        async with app.state.db.acquire() as db, db.transaction():
            new = await db.fetchval("INSERT INTO follows VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING 1", reader, author)
            if new:  # a second click must not count twice
                await db.execute("UPDATE users SET followers = followers + 1, star = star OR followers + 1 >= $2 WHERE id = $1", author, STAR_AT)
    except asyncpg.ForeignKeyViolationError:
        raise HTTPException(404, "No such user")
    await app.state.cache.delete(feeds.key(reader))  # built again at the next visit
    return {"following": True}


@app.delete("/users/{reader}/follows/{author}")
async def unfollow(reader: int, author: int):
    async with app.state.db.acquire() as db, db.transaction():
        gone = await db.fetchval("DELETE FROM follows WHERE reader = $1 AND author = $2 RETURNING 1", reader, author)
        if gone:
            await db.execute("UPDATE users SET followers = followers - 1 WHERE id = $1", author)
    return {"following": False}  # old posts are filtered out when the feed is shown
#endregion


#region publish
class NewPost(BaseModel):
    author: int
    body: str = Field(min_length=1, max_length=2000)


@app.post("/posts", status_code=201)
async def publish(post: NewPost):
    async with app.state.db.acquire() as db, db.transaction():
        star = await db.fetchval("SELECT star FROM users WHERE id = $1", post.author)
        if star is None:
            raise HTTPException(404, "No such user")
        id = await db.fetchval("INSERT INTO posts (author, body) VALUES ($1, $2) RETURNING id", post.author, post.body)
        if MODE != "pull" and not star:  # the post and its delivery note are saved together, or not at all
            await db.execute("INSERT INTO deliveries VALUES ($1)", id)
    return {"id": id}
#endregion


#region collect
async def collect(reader: int, before: int, limit: int, only_stars: bool = False) -> list[int]:
    """The newest posts of everybody this reader follows, a few from each author."""
    rows = await app.state.db.fetch("""
        SELECT newest.id
        FROM follows f
        JOIN users u ON u.id = f.author AND (u.star OR NOT $4)
        CROSS JOIN LATERAL (
          SELECT id FROM posts WHERE author = f.author AND id < $2 ORDER BY id DESC LIMIT $3
        ) newest
        WHERE f.reader = $1
        ORDER BY newest.id DESC LIMIT $3""", reader, before, limit, only_stars)
    return [r["id"] for r in rows]
#endregion


#region read
async def page_of(reader: int, before: int) -> list[int]:
    if MODE == "pull":
        return await collect(reader, before, PAGE)

    ids = await feeds.stored(app.state.cache, reader, before, PAGE)
    if ids is None:
        await feeds.rebuild(app.state.cache, reader, lambda: collect(reader, feeds.NEWEST, feeds.KEEP))
        ids = await feeds.stored(app.state.cache, reader, before, PAGE) or []
    if len(ids) < PAGE:  # scrolled past the end of the stored feed: ask the database
        return await collect(reader, before, PAGE)
    stars = await collect(reader, before, PAGE, only_stars=True)
    return sorted({*ids, *stars}, reverse=True)[:PAGE]


@app.get("/users/{reader}/feed")
async def feed(reader: int, before: int = Query(feeds.NEWEST, ge=1)):
    ids = await page_of(reader, before)
    # Delivery may be approximate, but permission is exact: check it at the last moment.
    rows = await app.state.db.fetch("""
        SELECT p.id, p.author, p.body, p.created_at
        FROM posts p JOIN follows f ON f.author = p.author AND f.reader = $1
        WHERE p.id = ANY($2) ORDER BY p.id DESC""", reader, ids)
    return {"posts": [dict(r) for r in rows], "next": ids[-1] if len(ids) == PAGE else None}
#endregion


#region offset
@app.get("/users/{reader}/feed-by-page")
async def feed_by_page(reader: int, page: int = Query(0, ge=0)):
    """The version that most people write first. Do not use it."""
    rows = await app.state.db.fetch("""
        SELECT p.id FROM posts p JOIN follows f ON f.author = p.author
        WHERE f.reader = $1 ORDER BY p.id DESC LIMIT $2 OFFSET $3""", reader, PAGE, page * PAGE)
    return {"posts": [dict(r) for r in rows]}
#endregion
