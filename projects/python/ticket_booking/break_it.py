"""Four ways to break ticket booking: race, pairs, bank, rush."""
import asyncio
import random
import time

import asyncpg

import lab

URL, BANK = "http://127.0.0.1:8001", "http://127.0.0.1:8009"
SEATS = [f"{row}{n}" for row in "ABCDE" for n in range(1, 11)]


async def hold(web, seats: list[str], ticket: str = ""):
    async with web.post(f"{URL}/events/1/holds", json={"buyer": "x", "seats": seats}, headers={"X-Ticket": ticket}) as answer:
        return answer.status, (await answer.json())["order"] if answer.status == 201 else None


async def race():
    """For each of 50 seats, 20 people press the button together. How many are told "it is yours"?"""
    rows, wishes = [], [[seat] for seat in SEATS for _ in range(20)]
    for name, how in [("Look first, then take", "check"), ("Look and take in one step", "ordered")]:
        await lab.fresh("ticket_booking")
        server = await lab.serve("ticket_booking.app:app", 8001, HOLD=how)
        async with lab.visitors() as web:
            answers, _, _ = await lab.crowd([lambda w=w: hold(web, w) for w in wishes])
        server.stop()
        promised, real = sum(status == 201 for status, _ in answers), len(SEATS)
        if how == "ordered":
            assert promised == real, promised
        rows.append([name, str(real), str(promised), str(promised - real)])
    lab.show("ticket_booking", "race", ["1,000 buyers at once", "Seats", "Buyers told yes", "Angry people at the door"], rows)


async def pairs():
    """Everybody wants two seats, and clicks them in a different order."""
    rows, luck = [], random.Random(7)
    wishes = [luck.sample(SEATS[:6], 2) for _ in range(400)]
    for name, how in [("Lock in the order of the clicks", "each"), ("Lock in the same order", "ordered")]:
        await lab.fresh("ticket_booking")
        server = await lab.serve("ticket_booking.app:app", 8001, HOLD=how, HOLD_SECONDS=0.01)  # seats come back at once, so the fight goes on
        async with lab.visitors() as web:
            answers, waits, _ = await lab.crowd([lambda w=w: hold(web, w) for w in wishes])
        server.stop()
        broken = sum(status == 500 for status, _ in answers)
        if how == "ordered":
            assert broken == 0, broken
        rows.append([name, str(broken), f"{lab.p(waits, 99):,.0f} ms"])
    lab.show("ticket_booking", "pairs", ["400 buyers want two seats each", "Deadlocks", "p99"], rows)


async def bank():
    """The bank loses 30% of its answers, and our server dies once in the middle."""
    rows = []
    for name, keys in [("A new key for each try", "new-key"), ("One key for each order", "same-key")]:
        await lab.fresh("ticket_booking")
        money = await lab.serve("ticket_booking.bank:app", 8009)
        server = await lab.serve("ticket_booking.app:app", 8001, PAY=keys)
        async with lab.visitors() as web:
            orders = [(await hold(web, [seat]))[1] for seat in SEATS]

            async def pay(order):
                for _ in range(20):  # an impatient buyer keeps clicking
                    try:
                        async with web.post(f"{URL}/orders/{order}/pay") as answer:
                            if (await answer.json()).get("state") == "paid":
                                return
                    except (OSError, lab.aiohttp.ClientError):
                        pass
                    await asyncio.sleep(0.3)

            buyers = asyncio.gather(*(pay(o) for o in orders))
            await asyncio.sleep(0.15)
            server.kill()
            server = await lab.serve("ticket_booking.app:app", 8001, PAY=keys)
            await buyers
            async with web.get(f"{BANK}/charges") as answer:
                charges = [c["order"] for c in await answer.json()]
        server.stop()
        money.kill()
        db = await asyncpg.connect(lab.DATABASE_URL)
        sold = await db.fetchval("SELECT count(*) FROM seats WHERE state = 'sold'")
        await db.close()
        if keys == "same-key":
            assert (sold, len(charges), len(set(charges))) == (50, 50, 50), (sold, len(charges))
        rows.append([name, str(sold), str(len(charges)), str(len(charges) - len(set(charges)))])
    lab.show("ticket_booking", "bank", ["50 orders, a bad line to the bank", "Seats sold", "Payments taken", "Taken too often"], rows)


async def rush():
    """3,000 people arrive in the same second."""
    rows = []
    for name, on in [("Open door", "off"), ("Waiting room, 300 a second", "on")]:
        await lab.fresh("ticket_booking")
        server = await lab.serve("ticket_booking.app:app", 8001, GATE=on, RATE=300)
        door = await lab.serve("ticket_booking.app:app", 8002)  # the crowd waits at another server
        waits = []
        async with lab.visitors(200) as web:
            async def person():
                ticket = ""
                if on == "on":
                    async with web.post("http://127.0.0.1:8002/events/1/queue") as answer:
                        turn = await answer.json()
                    ticket = turn["ticket"]
                    await asyncio.sleep(turn["wait"] + 0.05)
                start = time.perf_counter()
                status, _ = await hold(web, [random.choice(SEATS)], ticket)
                waits.append((time.perf_counter() - start) * 1000)
                assert status in (201, 409), status

            await asyncio.gather(*(person() for _ in range(3000)))
        server.stop()
        door.stop()
        waits.sort()
        assert len(waits) == 3000
        rows.append([name, f"{lab.p(waits, 50):,.0f} ms", f"{lab.p(waits, 99):,.0f} ms"])
    lab.show("ticket_booking", "rush", ["3,000 people in one second", "Booking, p50", "Booking, p99"], rows)


if __name__ == "__main__":
    lab.main("ticket_booking", {"race": race, "pairs": pairs, "bank": bank, "rush": rush})
