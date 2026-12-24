"""Reads the click notes in bundles and adds them up. Safe to kill at any moment."""
import asyncio
import os
from collections import Counter
from datetime import datetime, timezone

import asyncpg
import redis.asyncio as redis

from lab import DATABASE_URL, REDIS_URL

SAFE = os.getenv("SAFE", "on") == "on"  # "off" stores the place and the counts separately


def minute_of(note_id: str) -> datetime:
    """Redis puts the time in milliseconds at the front of each ID."""
    seconds = int(note_id.split("-")[0]) // 1000
    return datetime.fromtimestamp(seconds - seconds % 60, timezone.utc)


ADD = """INSERT INTO clicks VALUES ($1, $2, $3)
         ON CONFLICT (code, minute) DO UPDATE SET total = clicks.total + excluded.total"""


#region bundle
async def one_bundle(db, cache) -> int:
    async with db.transaction():
        # The lock means that a second counter waits here instead of counting twice.
        last = await db.fetchval("SELECT last_id FROM reader FOR UPDATE")
        found = await cache.xread({"clicks": last}, count=1000)
        if not found:
            return 0
        notes = found[0][1]
        totals = Counter((note["code"], minute_of(id)) for id, note in notes)
        await db.executemany(ADD, [(code, minute, n) for (code, minute), n in sorted(totals.items())])
        await db.execute("UPDATE reader SET last_id = $1", notes[-1][0])
    return len(notes)
#endregion


#region unsafe
async def unsafe_bundle(db, cache) -> int:
    last = await db.fetchval("SELECT last_id FROM reader")
    found = await cache.xread({"clicks": last}, count=1000)
    if not found:
        return 0
    notes = found[0][1]
    totals = Counter((note["code"], minute_of(id)) for id, note in notes)
    await db.executemany(ADD, [(code, minute, n) for (code, minute), n in sorted(totals.items())])
    # A crash exactly here counts the whole bundle a second time.
    await asyncio.sleep(0.01)
    await db.execute("UPDATE reader SET last_id = $1", notes[-1][0])
    return len(notes)
#endregion


async def main():
    db = await asyncpg.connect(DATABASE_URL)
    cache = redis.from_url(REDIS_URL, decode_responses=True)
    while True:
        if not await (one_bundle if SAFE else unsafe_bundle)(db, cache):
            await asyncio.sleep(0.2)


if __name__ == "__main__":
    asyncio.run(main())
