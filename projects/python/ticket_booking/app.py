"""Ticket booking. HOLD and PAY switch between the version that fails and the one that works."""
import asyncio
import contextlib
import os
import pathlib
import uuid
from contextlib import asynccontextmanager

import aiohttp
import asyncpg
from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from lab import DATABASE_URL, connect_redis
from ticket_booking import gate

HOLD = os.getenv("HOLD", "ordered")     # "check", "each" or "ordered"
PAY = os.getenv("PAY", "same-key")      # "new-key" charges again at every retry
HOLD_SECONDS = float(os.getenv("HOLD_SECONDS", 300))
BANK = os.getenv("BANK", "http://127.0.0.1:8009")
PRICE = 4500


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.cache = connect_redis()
    async with (asyncpg.create_pool(DATABASE_URL, min_size=10, max_size=10) as db,
                aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=1)) as web):
        app.state.db, app.state.web = db, web
        job = asyncio.create_task(settle_forgotten())
        yield
        job.cancel()
    await app.state.cache.aclose()


app = FastAPI(lifespan=lifespan)
app.include_router(gate.router)


@app.get("/health")
async def health():
    return "ok"


@app.get("/")
async def page():
    return FileResponse(pathlib.Path(__file__).parent / "index.html")


@app.get("/events/{event}/seats")
async def seat_map(event: int):
    rows = await app.state.db.fetch("""
        SELECT seat, CASE WHEN state = 'held' AND held_until < now() THEN 'free' ELSE state END AS state
        FROM seats WHERE event = $1 ORDER BY left(seat, 1), length(seat), seat""", event)
    return {r["seat"]: r["state"] for r in rows}


class Wish(BaseModel):
    buyer: str = Field(min_length=1, max_length=80)
    seats: list[str] = Field(min_length=1, max_length=4)


class Taken(Exception):
    pass


@app.post("/events/{event}/holds", status_code=201, dependencies=[Depends(gate.only_with_a_turn)])
async def hold(event: int, wish: Wish):
    order, seats = uuid.uuid4(), list(dict.fromkeys(wish.seats))
    take = {"check": check_then_take, "each": take_each, "ordered": take_ordered}[HOLD]
    try:
        async with app.state.db.acquire() as db, db.transaction():
            await take(db, event, seats, order)
            await db.execute("INSERT INTO orders (id, event, buyer, seats, cents) VALUES ($1, $2, $3, $4, $5)",
                             order, event, wish.buyer, seats, PRICE * len(seats))
    except Taken:
        raise HTTPException(409, "Somebody was quicker. Please choose other seats")
    except asyncpg.DeadlockDetectedError:
        raise HTTPException(500, "Two buyers waited for each other, and the database stopped one of them")
    return {"order": str(order), "seconds": HOLD_SECONDS}


#region check
async def check_then_take(db, event, seats, order):
    free = await db.fetchval("SELECT count(*) FROM seats WHERE event = $1 AND seat = ANY($2) AND state = 'free'", event, seats)
    if free < len(seats):
        raise Taken
    # Between these two lines, fifty others have also read "free".
    await db.execute("""
        UPDATE seats SET state = 'held', held_by = $3, held_until = now() + $4 * interval '1 second'
        WHERE event = $1 AND seat = ANY($2)""", event, seats, order, HOLD_SECONDS)
#endregion


#region each
async def take_each(db, event, seats, order):
    for seat in seats:  # in the order in which the buyer clicked
        done = await db.fetchval("""
            UPDATE seats SET state = 'held', held_by = $3, held_until = now() + $4 * interval '1 second'
            WHERE event = $1 AND seat = $2 AND (state = 'free' OR (state = 'held' AND held_until < now()))
            RETURNING 1""", event, seat, order, HOLD_SECONDS)
        if not done:
            raise Taken
#endregion


#region ordered
async def take_ordered(db, event, seats, order):
    taken = await db.fetch("""
        WITH mine AS (
          SELECT seat FROM seats
          WHERE event = $1 AND seat = ANY($2) AND (state = 'free' OR (state = 'held' AND held_until < now()))
          ORDER BY seat FOR UPDATE          -- everybody locks in the same order
        )
        UPDATE seats s SET state = 'held', held_by = $3, held_until = now() + $4 * interval '1 second'
        FROM mine WHERE s.event = $1 AND s.seat = mine.seat RETURNING s.seat""", event, seats, order, HOLD_SECONDS)
    if len(taken) < len(seats):
        raise Taken                         # the transaction gives back what it had
#endregion


#region pay
@app.post("/orders/{order}/pay")
async def pay(order: uuid.UUID):
    async with app.state.db.acquire() as db, db.transaction():
        found = await db.fetchrow("SELECT * FROM orders WHERE id = $1 FOR UPDATE", order)
        if not found:
            raise HTTPException(404, "No such order")
        if found["state"] == "paid":
            return {"state": "paid"}        # a second click is welcome, and free
        if found["state"] == "failed":
            raise HTTPException(409, "This order was closed")
        if found["state"] == "held":
            # The seats decide, not the order: they may already belong to somebody else.
            kept = await db.fetch("""
                UPDATE seats SET state = 'paying'
                WHERE held_by = $1 AND state = 'held' AND held_until > now() RETURNING seat""", order)
            if len(kept) < len(found["seats"]):
                raise HTTPException(410, "Your time is over, and the seats went back")
            await db.execute("UPDATE orders SET state = 'paying', changed_at = now() WHERE id = $1", order)
    # No transaction is open while we wait for the bank.
    return {"state": await settle(order, found["cents"])}
#endregion


#region settle
async def settle(order: uuid.UUID, cents: int) -> str:
    for attempt in range(3):
        key = str(order) if PAY == "same-key" else str(uuid.uuid4())
        try:
            charge = {"order": str(order), "cents": cents}
            async with app.state.web.post(f"{BANK}/charges", json=charge, headers={"Idempotency-Key": key}) as answer:
                if answer.status < 500:
                    await finish(order, answer.status == 200)
                    return "paid" if answer.status == 200 else "failed"
        except (aiohttp.ClientError, asyncio.TimeoutError):
            pass                            # we do not know. So ask again, with the same key
        await asyncio.sleep(0.1 * 2**attempt)
    return "paying"                         # still unknown. The seats stay ours until we know


async def finish(order: uuid.UUID, paid: bool):
    async with app.state.db.acquire() as db, db.transaction():
        await db.execute("UPDATE orders SET state = $2, changed_at = now() WHERE id = $1 AND state = 'paying'", order, "paid" if paid else "failed")
        await db.execute("UPDATE seats SET state = $2, held_until = NULL WHERE held_by = $1 AND state = 'paying'", order, "sold" if paid else "free")


async def settle_forgotten():
    """A server may die between the bank and the database. Somebody has to finish the story."""
    while True:
        await asyncio.sleep(2)
        with contextlib.suppress(asyncpg.PostgresError, OSError):
            open_orders = await app.state.db.fetch("""
                SELECT id, cents FROM orders
                WHERE state = 'paying' AND changed_at < now() - interval '5 seconds' LIMIT 50""")
            for row in open_orders:
                await settle(row["id"], row["cents"])
#endregion
