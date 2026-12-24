"""The waiting room. It needs one counter and one clock, and no list of people."""
import hashlib
import hmac
import os
import time

from fastapi import APIRouter, Header, HTTPException, Request

RATE = float(os.getenv("RATE", 100))        # people let in each second
GATE = os.getenv("GATE", "off") == "on"
SECRET = os.getenv("SECRET", "only-for-your-laptop").encode()
OPENS_IN = float(os.getenv("OPENS_IN", 2))  # seconds between the first visitor and the first turn
STAY = 600                                  # seconds a pass stays good after your turn
router = APIRouter()


#region ticket
def sign(event: int, number: int) -> str:
    text = f"{event}.{number}"
    return f"{text}.{hmac.new(SECRET, text.encode(), hashlib.sha256).hexdigest()}"


def read(ticket: str) -> tuple[int, int]:
    try:
        event, number, _ = ticket.split(".")
        if hmac.compare_digest(sign(int(event), int(number)), ticket):
            return int(event), int(number)
    except ValueError:
        pass
    raise HTTPException(403, "This ticket is not from us")
#endregion


#region turn
async def seconds_left(cache, event: int, number: int) -> float:
    """Below zero means: your turn has come. No list, no loop, only arithmetic."""
    opened = float(await cache.get(f"gate:{event}:opened") or time.time())
    return opened + number / RATE - time.time()


@router.post("/events/{event}/queue")
async def join(event: int, request: Request):
    cache = request.app.state.cache
    await cache.set(f"gate:{event}:opened", time.time() + OPENS_IN, nx=True)
    number = await cache.incr(f"gate:{event}:last")
    return {"ticket": sign(event, number), "wait": max(0, await seconds_left(cache, event, number))}


async def only_with_a_turn(event: int, request: Request, x_ticket: str = Header("")):
    if not GATE:
        return
    for_event, number = read(x_ticket)
    left = await seconds_left(request.app.state.cache, event, number)
    if for_event != event or left > 0:
        raise HTTPException(425, "It is not your turn yet")
    if left < -STAY:
        raise HTTPException(410, "Your turn is over. Please queue again")
#endregion
