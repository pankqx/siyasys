"""Three ways to break the URL shortener: hot-link, slow-cache, crash."""
import asyncio

import asyncpg
import redis.asyncio as redis

import lab

URL = "http://127.0.0.1:8001"


async def make_link(web) -> str:
    async with web.post(f"{URL}/links", json={"url": "https://example.com/a/long/path"}) as answer:
        return (await answer.json())["code"]


def visit(web, code):
    async def job():
        async with web.get(f"{URL}/{code}", allow_redirects=False) as answer:
            return answer.status
    return job


async def hot_link():
    """Everybody opens the same link. Where should the click be counted?"""
    rows = []
    for name, clicks in [("Add 1 in the redirect", "row"), ("Leave a note, add up later", "stream")]:
        await lab.fresh("url_shortener")
        server = await lab.serve("url_shortener.app:app", 8001, CLICKS=clicks)
        async with lab.visitors() as web:
            code = await make_link(web)
            await lab.crowd([visit(web, code)] * 500)  # warm up

            answers, waits, seconds = await lab.crowd([visit(web, code)] * 10_000)
        server.stop()
        assert set(answers) == {302}
        if clicks == "stream":
            cache = redis.from_url(lab.REDIS_URL)
            assert await cache.xlen("clicks") == 10_500, await cache.xlen("clicks")
            await cache.aclose()
            counter = lab.Program("-m", "url_shortener.counter")
        db = await asyncpg.connect(lab.DATABASE_URL)
        while await db.fetchval("SELECT coalesce(sum(total), 0)::bigint FROM clicks") < 10_500:
            await asyncio.sleep(0.1)
        await asyncio.sleep(1.5)  # Postgres publishes its statistics with a delay
        writes = await db.fetchval("SELECT n_tup_ins + n_tup_upd FROM pg_stat_user_tables WHERE relname = 'clicks'")
        await db.close()
        if clicks == "stream":
            counter.stop()
        rows.append([name, f"{len(waits) / seconds:,.0f}", f"{lab.p(waits, 99):.0f} ms", f"{writes:,}"])
    lab.show("url_shortener", "hot-link", ["How clicks are counted", "Redirects a second", "p99", "Database writes for 10,500 clicks"], rows)


async def slow_cache():
    """A cache that accepts calls and never answers. This is worse than one that is gone."""
    async def never_answer(reader, writer):
        await asyncio.sleep(3600)

    rows = []
    for name, cache in [("Trust the cache", "trusting"), ("Wait 250 ms at most, then leave it alone", "guarded")]:
        silent = await asyncio.start_server(never_answer, "127.0.0.1", 6399)
        db = await asyncpg.connect(lab.DATABASE_URL)
        await db.execute("INSERT INTO links VALUES ('demo', 'https://example.com') ON CONFLICT DO NOTHING")
        await db.close()
        server = await lab.serve("url_shortener.app:app", 8001, CACHE=cache, REDIS_URL="redis://127.0.0.1:6399")

        async with lab.visitors() as web:
            async def patient():
                try:
                    return await asyncio.wait_for(visit(web, "demo")(), 2)
                except asyncio.TimeoutError:
                    return "gave up"
            answers, waits, _ = await lab.crowd([patient] * (64 if cache == "trusting" else 5000))
        server.kill()
        silent.close()
        good = answers.count(302) / len(answers)
        if cache == "guarded":
            assert good == 1
        rows.append([name, f"{good:.0%}", f"{lab.p(waits, 50):,.0f} ms", f"{waits[-1]:,.0f} ms"])
    lab.show("url_shortener", "slow-cache", ["When Redis stops answering", "Visitors who arrive", "p50", "Slowest"], rows)


async def crash():
    """Kill the counting program again and again. Do the totals still agree?"""
    rows, clicks = [], 100_000
    for name, safe in [("Counts and place saved separately", "off"), ("Both in one transaction", "on")]:
        await lab.fresh("url_shortener")
        cache, db = redis.from_url(lab.REDIS_URL), await asyncpg.connect(lab.DATABASE_URL)
        for _ in range(clicks // 1000):
            pipe = cache.pipeline(transaction=False)
            for _ in range(1000):
                pipe.xadd("clicks", {"code": "demo"})
            await pipe.execute()

        for life in range(15):  # a short life, then a crash
            counter = lab.Program("-m", "url_shortener.counter", SAFE=safe)
            await asyncio.sleep(0.35 + life * 0.013)
            counter.kill()
        counter = lab.Program("-m", "url_shortener.counter", SAFE=safe)
        newest = (await cache.xrevrange("clicks", count=1))[0][0].decode()
        while await db.fetchval("SELECT last_id FROM reader") != newest:
            await asyncio.sleep(0.1)
        counter.stop()
        counted = await db.fetchval("SELECT sum(total)::bigint FROM clicks")
        await db.close()
        await cache.aclose()
        if safe == "on":
            assert counted == clicks, counted
        rows.append([name, f"{clicks:,}", f"{counted:,}", f"{counted - clicks:+,}" if counted != clicks else "0"])
    lab.show("url_shortener", "crash", ["After 15 crashes", "Real clicks", "Counted", "Error"], rows)


if __name__ == "__main__":
    lab.main("url_shortener", {"hot-link": hot_link, "slow-cache": slow_cache, "crash": crash})
