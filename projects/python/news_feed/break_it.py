"""Four ways to break the news feed: star, read, scroll, crash."""
import asyncio
import time

import asyncpg
import redis.asyncio as redis

import lab
from news_feed.feeds import key

URL = "http://127.0.0.1:8001"
STAR, ANA, BEN = 1, 2, 3  # Ben follows Ana


async def world(fans: int, star: bool):
    """A star with many fans who are all active, and Ana with one follower."""
    db, cache = await asyncpg.connect(lab.DATABASE_URL), redis.from_url(lab.REDIS_URL, decode_responses=True)
    await db.execute(f"INSERT INTO users (id) SELECT generate_series(1, {fans + 3})")
    await db.execute(f"INSERT INTO follows SELECT generate_series(4, {fans + 3}), {STAR}")
    await db.execute(f"INSERT INTO follows VALUES ({BEN}, {ANA})")
    await db.execute("UPDATE users SET followers = $1, star = $2 WHERE id = $3", fans, star, STAR)
    pipe = cache.pipeline(transaction=False)
    for reader in range(3, fans + 4):
        pipe.zadd(key(reader), {"open": "inf", "ready": "inf"})
    await pipe.execute()
    return db, cache


async def post(web, author: int) -> int:
    async with web.post(f"{URL}/posts", json={"author": author, "body": "hello"}) as answer:
        return (await answer.json())["id"]


async def feed(web, reader: int, before: int | None = None) -> dict:
    async with web.get(f"{URL}/users/{reader}/feed", params={"before": before} if before else {}) as answer:
        return await answer.json()


async def star():
    """A star posts five times. A second later, Ana writes to her one follower."""
    rows, fans = [], 100_000
    for name, special in [("Deliver every post", False), ("Do not deliver stars", True)]:
        await lab.fresh("news_feed")
        db, cache = await world(fans, special)
        server, carrier = await lab.serve("news_feed.app:app", 8001), lab.Program("-m", "news_feed.carrier")
        await asyncio.sleep(1)
        async with lab.visitors() as web:
            for _ in range(5):
                await post(web, STAR)
            start, id = time.perf_counter(), await post(web, ANA)
            while await cache.zscore(key(BEN), str(id)) is None:
                await asyncio.sleep(0.005)
            wait = time.perf_counter() - start
            assert len((await feed(web, 4))["posts"]) == 5  # a fan sees all five either way
        for program in (server, carrier):
            program.stop()
        await db.close()
        await cache.aclose()
        rows.append([name, "0" if special else f"{5 * fans:,}", f"{wait:.2f} s"])
    lab.show("news_feed", "star", ["A star with 100,000 fans posts 5 times", "Feed entries written", "Ana's friend waits"], rows)


async def read():
    """300 readers, each following 300 of 20,000 authors. Who does the sorting?"""
    rows = []
    db = await asyncpg.connect(lab.DATABASE_URL)
    await db.execute("""
        INSERT INTO users (id) SELECT generate_series(1, 20300);
        INSERT INTO follows SELECT r, 1 + (r * 7919 + a * 61) % 20000 FROM generate_series(20001, 20300) r, generate_series(1, 300) a ON CONFLICT DO NOTHING;
        INSERT INTO posts (author, body) SELECT 1 + (n * 7::bigint) % 20000, 'post ' || n FROM generate_series(1, 400000) n;
        ANALYZE;""")
    await db.close()
    for name, mode in [("Collect when reading", "pull"), ("Finished feeds", "mixed")]:
        server = await lab.serve("news_feed.app:app", 8001, MODE=mode)
        async with lab.visitors(32) as web:
            def visit(n):
                return lambda: feed(web, 20001 + n % 300)
            await lab.crowd(map(visit, range(300)), 32)  # build the feeds once
            answers, waits, seconds = await lab.crowd(map(visit, range(3000)), 32)
        server.stop()
        assert all(len(a["posts"]) == 20 for a in answers)
        rows.append([name, f"{len(waits) / seconds:,.0f}", f"{lab.p(waits, 50):.0f} ms", f"{lab.p(waits, 99):.0f} ms"])
    lab.show("news_feed", "read", ["How a feed is made", "Feeds a second", "p50", "p99"], rows)


async def scroll():
    """Ben reads ten pages, and seven new posts arrive while he reads each one."""
    db, cache = await world(1, False)
    server, carrier = await lab.serve("news_feed.app:app", 8001), lab.Program("-m", "news_feed.carrier")
    rows = []
    async with lab.visitors() as web:
        for name in ["Page numbers (OFFSET)", "Cursor (posts older than this one)"]:
            await db.execute(f"INSERT INTO posts (author, body) SELECT {ANA}, 'old' FROM generate_series(1, 400)")
            await cache.delete(key(BEN))
            seen, before = [], None
            for page in range(10):
                if name.startswith("Page"):
                    async with web.get(f"{URL}/users/{BEN}/feed-by-page", params={"page": page}) as answer:
                        got = await answer.json()
                else:
                    got = await feed(web, BEN, before)
                    before = got["next"]
                seen += [p["id"] for p in got["posts"]]
                for _ in range(7):
                    await post(web, ANA)
            twice = len(seen) - len(set(seen))
            rows.append([name, str(len(seen)), str(twice)])
    assert twice == 0 and len(seen) == 200
    for program in (server, carrier):
        program.stop()
    await db.close()
    await cache.aclose()
    lab.show("news_feed", "scroll", ["How the next page is asked for", "Posts shown", "Shown twice"], rows)


async def crash():
    """The carrier dies in the middle of 100,000 letterboxes."""
    rows, fans = [], 100_000
    for name, safe in [("Throw the note away first", "off"), ("Throw it away when done", "on")]:
        await lab.fresh("news_feed")
        db, cache = await world(fans, False)
        id = await db.fetchval(f"INSERT INTO posts (author, body) VALUES ({STAR}, 'hello') RETURNING id")
        await db.execute("INSERT INTO deliveries VALUES ($1)", id)
        carrier = lab.Program("-m", "news_feed.carrier", SAFE=safe)
        while await cache.zscore(key(20_000), str(id)) is None:
            await asyncio.sleep(0.002)
        carrier.kill()
        carrier = lab.Program("-m", "news_feed.carrier", SAFE=safe)
        await asyncio.sleep(3)
        carrier.stop()
        pipe = cache.pipeline(transaction=False)
        for reader in range(4, fans + 4):
            pipe.zscore(key(reader), str(id))
        got = sum(score is not None for score in await pipe.execute())
        await db.close()
        await cache.aclose()
        if safe == "on":
            assert got == fans, got
        rows.append([name, f"{got:,}", f"{fans - got:,}"])
    lab.show("news_feed", "crash", ["The carrier crashes once", "Got the post", "Never got it"], rows)


if __name__ == "__main__":
    lab.main("news_feed", {"star": star, "read": read, "scroll": scroll, "crash": crash})
