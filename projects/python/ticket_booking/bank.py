"""A pretend payment company. Like a real one, it sometimes takes the money and then the answer gets lost."""
import asyncio
import os
import random

from fastapi import FastAPI, Header
from pydantic import BaseModel

LOSE = float(os.getenv("LOSE", 0.3))  # the share of answers that never arrive
app = FastAPI()
charges: dict[str, dict] = {}


class Charge(BaseModel):
    order: str
    cents: int


@app.get("/health")
async def health():
    return "ok"


@app.post("/charges")
async def charge(new: Charge, idempotency_key: str = Header()):
    if idempotency_key not in charges:  # the same key never takes money twice
        charges[idempotency_key] = new.model_dump()
    if random.random() < LOSE:
        await asyncio.sleep(5)          # the money is taken, but nobody hears about it in time
    return {"paid": True}


@app.get("/charges")
async def statement():
    return list(charges.values())
