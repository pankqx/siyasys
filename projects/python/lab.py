"""Shared tools for the experiments: a fresh database, real servers, and a crowd of visitors."""
import asyncio
import json
import os
import pathlib
import subprocess
import sys
import time

import aiohttp
import asyncpg
import redis.asyncio as redis

HERE = pathlib.Path(__file__).parent
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://siyasys:siyasys@localhost:5433/siyasys")
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6380")


def connect_redis(limit: float | None = None) -> redis.Redis:
    """At most 50 connections. When all are busy, wait for one instead of failing."""
    pool = redis.BlockingConnectionPool.from_url(
        REDIS_URL, max_connections=50, timeout=limit or 20, decode_responses=True,
        socket_timeout=limit, socket_connect_timeout=limit, retry=None)
    return redis.Redis.from_pool(pool)


async def fresh(project: str):
    """Empty tables and an empty Redis, so that every run starts the same way."""
    db = await asyncpg.connect(DATABASE_URL)
    await db.execute((HERE / project / "schema.sql").read_text(encoding="utf-8"))
    await db.close()
    cache = redis.from_url(REDIS_URL)
    await cache.flushdb()
    await cache.aclose()


class Program:
    """A real, separate process. `kill` is as rude as a power cut."""

    def __init__(self, *command: str, **settings):
        env = {**os.environ, **{k: str(v) for k, v in settings.items()}}
        self.process = subprocess.Popen([sys.executable, *command], cwd=HERE, env=env)

    def kill(self):
        self.process.kill()
        self.process.wait()

    def stop(self):
        self.process.terminate()
        try:
            self.process.wait(5)
        except subprocess.TimeoutExpired:
            self.kill()


async def serve(app: str, port: int, **settings) -> Program:
    """Start a web server and wait until it answers."""
    program = Program("-m", "uvicorn", app, "--port", str(port), "--log-level", "error", **settings)
    async with aiohttp.ClientSession() as web:
        for _ in range(100):
            try:
                async with web.get(f"http://127.0.0.1:{port}/health"):
                    return program
            except aiohttp.ClientError:
                await asyncio.sleep(0.1)
    program.kill()
    raise SystemExit(f"{app} did not start on port {port}. Is the port already in use?")


def visitors(at_once: int = 64) -> aiohttp.ClientSession:
    return aiohttp.ClientSession(connector=aiohttp.TCPConnector(limit=at_once))


async def crowd(jobs, at_once: int = 64):
    """Run many visits, `at_once` of them at a time. Returns the answers and the waiting times in ms."""
    jobs, answers, waits = iter(jobs), [], []

    async def visitor():
        for job in jobs:
            start = time.perf_counter()
            answers.append(await job())
            waits.append((time.perf_counter() - start) * 1000)

    start = time.perf_counter()
    await asyncio.gather(*(visitor() for _ in range(at_once)))
    return answers, sorted(waits), time.perf_counter() - start


def p(waits: list[float], percent: float) -> float:
    """The percentile: p(waits, 99) is the time that 99% of visitors stayed under."""
    return waits[min(len(waits) - 1, int(len(waits) * percent / 100))]


def show(project: str, name: str, columns: list[str], rows: list[list]):
    """Print a table. With SAVE=1 it is also stored, and the course page shows it."""
    rows = [[str(c) for c in row] for row in rows]
    widths = [max(len(r[i]) for r in [columns, *rows]) for i in range(len(columns))]
    print(f"\n{name}")
    for row in [columns, *rows]:
        print("  " + "   ".join(c.ljust(w) for c, w in zip(row, widths)))
    if os.getenv("SAVE"):
        file = HERE.parent / "results" / f"{project}.json"
        file.parent.mkdir(exist_ok=True)
        saved = json.loads(file.read_text()) if file.exists() else {}
        saved[name] = {"columns": columns, "rows": rows}
        file.write_text(json.dumps(saved, indent=1) + "\n")


def main(project: str, experiments: dict):
    """`python -m chat.break_it crash` runs one experiment, and without a name it runs them all."""
    names = sys.argv[1:] or list(experiments)
    unknown = [n for n in names if n not in experiments]
    if unknown:
        raise SystemExit(f"Unknown experiment {unknown[0]}. Choose from: {', '.join(experiments)}")

    async def run():
        for name in names:
            await fresh(project)
            await experiments[name]()

    asyncio.run(run())
