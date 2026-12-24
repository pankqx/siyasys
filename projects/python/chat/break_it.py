"""Three ways to break the chat: two-servers, crash, slow-phone."""
import asyncio
import json
import time

import aiohttp
import asyncpg

import lab
from chat.client import Device

ONE, TWO = "http://127.0.0.1:8001", "http://127.0.0.1:8002"


async def two_servers():
    """Ana is on server 1, Ben is on server 2. Do they hear each other?"""
    rows = []
    for name, bus in [("Servers do not talk", "off"), ("Servers talk through Redis", "on")]:
        await lab.fresh("chat")
        servers = [await lab.serve("chat.app:app", port, BUS=bus) for port in (8001, 8002)]
        people = [Device([ONE if i % 2 else TWO], "tea", f"user{i}") for i in range(20)]
        lives = [asyncio.create_task(d.live()) for d in people]
        await asyncio.gather(*(d.online.wait() for d in people))
        await asyncio.sleep(0.3)
        for i in range(200):
            await people[i % 20].send(f"message {i}")
            await asyncio.sleep(0.005)
        await asyncio.sleep(1)
        arrived = sum(len(d.got) for d in people)
        for life in lives:
            life.cancel()
        for server in servers:
            server.kill()
        if bus == "on":
            assert arrived == 4000, arrived
        rows.append([name, "4,000", f"{arrived:,}", f"{arrived / 4000:.0%}"])
    lab.show("chat", "two-servers", ["20 people, 200 messages", "Expected", "Arrived", "Share"], rows)


async def crash():
    """Kill servers in the middle of a conversation. What is lost, and what arrives twice?"""
    rows = []
    for name, careful in [("Simple device", False), ("Careful device", True)]:
        await lab.fresh("chat")
        servers = {port: await lab.serve("chat.app:app", port) for port in (8001, 8002)}
        people = [Device([ONE, TWO] if i % 2 else [TWO, ONE], "tea", f"user{i}", careful) for i in range(20)]
        lives = [asyncio.create_task(d.live()) for d in people]
        await asyncio.gather(*(d.online.wait() for d in people))
        await asyncio.sleep(0.3)

        async def killer():
            for port in (8001, 8002, 8001):
                await asyncio.sleep(1)
                servers[port].kill()
                servers[port] = await lab.serve("chat.app:app", port)

        chaos = asyncio.create_task(killer())
        for i in range(1000):
            await people[i % 20].send(f"message {i}")
            await asyncio.sleep(0.005)
        await chaos
        await asyncio.sleep(5)
        db = await asyncpg.connect(lab.DATABASE_URL)
        stored = await db.fetchval("SELECT count(*) FROM messages")
        await db.close()
        lost = sum(1000 - len({m["body"] for m in d.got}) for d in people)
        twice = sum(len(d.got) - len({m["body"] for m in d.got}) for d in people)
        ordered = all([m["seq"] for m in d.got] == sorted(m["seq"] for m in d.got) for d in people)
        for life in lives:
            life.cancel()
        for server in servers.values():
            server.kill()
        if careful:
            assert (stored, lost, twice, ordered) == (1000, 0, 0, True), (stored, lost, twice, ordered)
        rows.append([name, f"{stored:,} of 1,000", f"{lost / 20_000:.1%}", str(twice), "yes" if ordered else "no"])
    lab.show("chat", "crash", ["3 servers killed", "Stored", "Never seen", "Seen twice", "In order"], rows)


async def slow_phone():
    """One phone stops reading. How long does everybody else wait?"""
    rows = []
    for name, outbox in [("Send to each person in turn", "off"), ("An outbox for each person", "on")]:
        await lab.fresh("chat")
        server = await lab.serve("chat.app:app", 8001, OUTBOX=outbox)
        async with aiohttp.ClientSession() as web:
            def join(user):
                return web.ws_connect(f"{ONE}/ws", params={"room": "tea", "user": user}, max_msg_size=0)
            async with join("ana") as ana, join("ben") as ben:
                # The slow phone opens a connection and never reads from it.
                reader, writer = await asyncio.open_connection("127.0.0.1", 8001, limit=1024)
                writer.write(b"GET /ws?room=tea&user=slow HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                             b"Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n")
                await asyncio.sleep(0.3)
                writer.transport.pause_reading()
                waits, total = [], 1500

                async def read():
                    async for raw in ben:
                        m = json.loads(raw.data)
                        if m["type"] == "message":
                            waits.append((time.time() - float(m["body"].split()[0])) * 1000)
                            if len(waits) == total:
                                return

                async def ignore():
                    async for _ in ana:
                        pass

                quiet = asyncio.create_task(ignore())
                ears = asyncio.create_task(read())
                for i in range(total):
                    await ana.send_json({"id": str(i), "body": f"{time.time()} {'x' * 8000}"})
                    await asyncio.sleep(0.004)
                await asyncio.wait([ears], timeout=5)
                ears.cancel()
                quiet.cancel()
                writer.transport.abort()
                server.kill()
        waits.sort()
        if outbox == "on":
            assert len(waits) == total, len(waits)
        rows.append([name, f"{len(waits):,} of {total:,}", f"{lab.p(waits, 99):,.0f} ms"])
    lab.show("chat", "slow-phone", ["One phone stops reading", "Messages Ben receives", "p99 of those"], rows)


if __name__ == "__main__":
    lab.main("chat", {"two-servers": two_servers, "crash": crash, "slow-phone": slow_phone})
