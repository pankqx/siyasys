"""A device that survives tunnels and crashes: it knows what it has, and what is not yet safe."""
import asyncio
import contextlib
import json
import random
import uuid

import aiohttp


#region device
class Device:
    def __init__(self, servers: list[str], room: str, user: str, careful: bool = True):
        self.servers, self.room, self.user, self.careful = servers, room, user, careful
        self.seen, self.got, self.waiting, self.socket = 0, [], {}, None
        self.online = asyncio.Event()

    async def send(self, body: str):
        id = str(uuid.uuid4())       # chosen once, and kept for every retry
        if self.careful:
            self.waiting[id] = body  # stays here until the server says "saved"
        if self.socket:
            with contextlib.suppress(ConnectionError, RuntimeError):
                await self.socket.send_json({"id": id, "body": body})

    async def live(self):
        async with aiohttp.ClientSession() as web:
            for attempt in range(1000):
                server = self.servers[attempt % len(self.servers)]
                seen = self.seen if self.careful else -1
                who = {"room": self.room, "user": self.user, "seen": seen}
                try:
                    async with web.ws_connect(f"{server}/ws", params=who) as socket:
                        self.socket = socket
                        self.online.set()
                        for id, body in list(self.waiting.items()):  # say again what may be lost
                            await socket.send_json({"id": id, "body": body})
                        async for raw in socket:
                            self.receive(json.loads(raw.data))
                except (aiohttp.ClientError, ConnectionError):
                    pass
                self.socket = None
                await asyncio.sleep(random.uniform(0.05, 0.3))  # not everybody at the same moment

    def receive(self, m: dict):
        if m["type"] == "saved":
            self.waiting.pop(m["id"], None)
        else:
            self.got.append(m)
            self.seen = m["seq"]
#endregion
