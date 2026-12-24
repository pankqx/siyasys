"""A chat server. Start as many as you like: they find each other through Redis."""
import asyncio
import contextlib
import json
import os
import pathlib
from contextlib import asynccontextmanager

import asyncpg
import redis.asyncio as redis
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse

from lab import DATABASE_URL, connect_redis

BUS = os.getenv("BUS", "on") == "on"        # "off": servers do not talk to each other
OUTBOX = os.getenv("OUTBOX", "on") == "on"  # "off": send to each person in turn, and wait
PAGE = 200


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.cache = connect_redis()
    async with asyncpg.create_pool(DATABASE_URL, min_size=5, max_size=10) as db:
        app.state.db = db
        jobs = [asyncio.create_task(listen()), asyncio.create_task(sweep())]
        yield
        for job in jobs:
            job.cancel()
    await app.state.cache.aclose()


app = FastAPI(lifespan=lifespan)


@app.get("/health")
async def health():
    return "ok"


@app.get("/")
async def page():
    return FileResponse(pathlib.Path(__file__).parent / "index.html")


#region save
async def save(room: str, sender: str, client_id: str, body: str) -> dict:
    """Store a message once, and give it the next number in its room."""
    async with app.state.db.acquire() as db, db.transaction():
        await db.execute("INSERT INTO rooms VALUES ($1) ON CONFLICT DO NOTHING", room)
        # This lock lets one message at a time into the room. Other rooms do not wait.
        last = await db.fetchval("SELECT last_seq FROM rooms WHERE room = $1 FOR UPDATE", room)
        old = await db.fetchval("SELECT seq FROM messages WHERE room = $1 AND client_id = $2", room, client_id)
        if old:
            return {"seq": old, "new": False}
        await db.execute("INSERT INTO messages (room, seq, client_id, sender, body) VALUES ($1, $2, $3, $4, $5)",
                         room, last + 1, client_id, sender, body)
        await db.execute("UPDATE rooms SET last_seq = $2 WHERE room = $1", room, last + 1)
    return {"seq": last + 1, "new": True}
#endregion


async def after(room: str, seq: int) -> list[dict]:
    rows = await app.state.db.fetch(
        "SELECT seq, client_id, sender, body FROM messages WHERE room = $1 AND seq > $2 ORDER BY seq LIMIT $3", room, seq, PAGE)
    return [dict(r) for r in rows]


#region person
class Person:
    """One open connection. It has its own small outbox, so a slow phone delays nobody else."""

    def __init__(self, socket: WebSocket, seen: int):
        self.socket, self.seen, self.gone = socket, seen, False
        self.outbox: asyncio.Queue[str] = asyncio.Queue(maxsize=500)

    async def give(self, message: dict):
        if not OUTBOX:
            await self.socket.send_text(json.dumps(message))
            return
        try:
            self.outbox.put_nowait(json.dumps(message))
        except asyncio.QueueFull:  # far behind: hang up. They reconnect and catch up from the database.
            self.gone = True
            self.goodbye = asyncio.create_task(self.hang_up())  # not awaited: saying goodbye is slow too

    async def hang_up(self):
        with contextlib.suppress(Exception):
            await self.socket.close(1013)

    async def post(self):
        while True:
            await self.socket.send_text(await self.outbox.get())
#endregion


#region room
class Room:
    """The people of one room who are connected to this server."""

    def __init__(self, name: str):
        self.name, self.people, self.seq, self.lock = name, set(), 0, asyncio.Lock()
        self.guests = 0  # everybody inside or just coming in

    async def advance(self, message: dict | None = None):
        """Bring everybody up to date. `message` is a shortcut: with it, we often need no database."""
        async with self.lock:
            if message and (message["seq"] == self.seq + 1 or not BUS):
                fresh = [message]
            elif message and message["seq"] <= self.seq:
                return
            else:  # something is missing in between, so read it from the truth
                fresh = await after(self.name, self.seq)
            while fresh:
                for m in fresh:
                    self.seq = m["seq"]
                    for person in list(self.people):
                        if m["seq"] > person.seen:
                            person.seen = m["seq"]
                            await person.give({"type": "message", **m})
                self.people = {person for person in self.people if not person.gone}
                fresh = await after(self.name, self.seq) if len(fresh) == PAGE else []


rooms: dict[str, Room] = {}
#endregion


#region bus
async def announce(room: str, message: dict):
    if BUS:
        await app.state.cache.publish("chat", json.dumps({"room": room, "message": message}))
    elif room in rooms:
        await rooms[room].advance(message)


async def listen():
    """Every server hears every announcement, and acts on the rooms it has people in."""
    while True:
        try:
            async with app.state.cache.pubsub() as radio:
                await radio.subscribe("chat")
                async for note in radio.listen():
                    if note["type"] == "message":
                        heard = json.loads(note["data"])
                        if heard["room"] in rooms:
                            await rooms[heard["room"]].advance(heard["message"])
        except (redis.RedisError, OSError):
            await asyncio.sleep(1)


async def sweep():
    """An announcement can get lost. Every 2 seconds, compare with the database."""
    while BUS:
        await asyncio.sleep(2)
        with contextlib.suppress(asyncpg.PostgresError, OSError):
            newest = await app.state.db.fetch("SELECT room, last_seq FROM rooms WHERE room = ANY($1)", list(rooms))
            for row in newest:
                if row["room"] in rooms and row["last_seq"] > rooms[row["room"]].seq:
                    await rooms[row["room"]].advance()
#endregion


#region socket
@app.websocket("/ws")
async def connect(socket: WebSocket, room: str, user: str, seen: int = -1):
    """`seen` is the number of the last message this device has. -1 means: only new ones, please."""
    await socket.accept()
    here = rooms.setdefault(room, Room(room))
    here.guests += 1
    me, postman = Person(socket, seen), None
    try:
        await catch_up(here, me)
        postman = asyncio.create_task(me.post())
        while True:
            m = json.loads(await socket.receive_text())
            saved = await save(room, user, m["id"], m["body"])
            await me.give({"type": "saved", "id": m["id"], "seq": saved["seq"]})  # first safe, then the tick
            if saved["new"]:
                await announce(room, {"seq": saved["seq"], "client_id": m["id"], "sender": user, "body": m["body"]})
    except (WebSocketDisconnect, RuntimeError):
        pass
    finally:
        if postman:
            postman.cancel()
        here.people.discard(me)
        here.guests -= 1
        if not here.guests:
            rooms.pop(room, None)
#endregion


#region catch-up
async def catch_up(here: Room, me: Person):
    newest = "SELECT last_seq FROM rooms WHERE room = $1"
    if me.seen < 0:
        me.seen = await app.state.db.fetchval(newest, here.name) or 0

    # A long absence is read in pages, while the room carries on without us.
    while len(missed := await after(here.name, me.seen)) == PAGE:
        for m in missed:
            await me.socket.send_text(json.dumps({"type": "message", **m}))
        me.seen = missed[-1]["seq"]

    # Only the last few are read under the lock, so that nothing slips in between.
    async with here.lock:
        if not here.people:
            here.seq = await app.state.db.fetchval(newest, here.name) or 0
        while missed := [m for m in await after(here.name, me.seen) if m["seq"] <= here.seq]:
            for m in missed:
                me.seen = m["seq"]
                await me.give({"type": "message", **m})
        here.people.add(me)
#endregion
