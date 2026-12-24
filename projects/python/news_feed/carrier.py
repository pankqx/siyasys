"""Puts new posts into the feeds of the followers. Start one, or ten."""
import asyncio
import os

import asyncpg
import redis.asyncio as redis

from lab import DATABASE_URL, REDIS_URL
from news_feed.feeds import deliver

SAFE = os.getenv("SAFE", "on") == "on"  # "off" throws the note away before the work is done
BUNDLE = 1000


#region carry
async def carry_one(db, cache) -> bool:
    async with db.transaction():
        # SKIP LOCKED: another carrier has that one, so take the next.
        note = await db.fetchrow("""
            DELETE FROM deliveries WHERE post_id = (
              SELECT post_id FROM deliveries ORDER BY post_id LIMIT 1 FOR UPDATE SKIP LOCKED
            ) RETURNING post_id, (SELECT author FROM posts WHERE id = post_id) AS author""")
        if not note:
            return False
        await to_followers(db, cache, note["post_id"], note["author"])
        # Only now does the note really disappear. After a crash it is still there,
        # and delivering the same post twice changes nothing.
    return True


async def to_followers(db, cache, post_id: int, author: int):
    last = -1
    while readers := [r["reader"] for r in await db.fetch(
            "SELECT reader FROM follows WHERE author = $1 AND reader > $2 ORDER BY reader LIMIT $3", author, last, BUNDLE)]:
        await deliver(cache, post_id, readers)
        last = readers[-1]
#endregion


async def carry_one_unsafe(db, cache) -> bool:
    note = await db.fetchrow("""
        DELETE FROM deliveries WHERE post_id = (SELECT min(post_id) FROM deliveries)
        RETURNING post_id, (SELECT author FROM posts WHERE id = post_id) AS author""")
    if note:
        await to_followers(db, cache, note["post_id"], note["author"])
    return note is not None


async def main():
    db = await asyncpg.connect(DATABASE_URL)
    cache = redis.from_url(REDIS_URL)
    while True:
        if not await (carry_one if SAFE else carry_one_unsafe)(db, cache):
            await asyncio.sleep(0.05)


if __name__ == "__main__":
    asyncio.run(main())
