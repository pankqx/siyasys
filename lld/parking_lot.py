"""A car park: several floors, three sizes, tickets, and prices that can be exchanged."""
from __future__ import annotations

import heapq
import itertools
import math
import threading
from dataclasses import dataclass
from enum import IntEnum
from typing import Callable, Protocol


#region model
class Size(IntEnum):
    MOTORBIKE = 1
    CAR = 2
    TRUCK = 3


@dataclass(frozen=True)
class Vehicle:
    plate: str
    size: Size


@dataclass(frozen=True, order=True)
class Spot:
    floor: int
    number: int
    size: Size


@dataclass(frozen=True)
class Ticket:
    id: int
    vehicle: Vehicle
    spot: Spot
    since: float  # seconds
#endregion


#region pricing
class Pricing(Protocol):
    def cents(self, size: Size, seconds: float) -> int: ...


class Hourly:
    """Every started hour counts, up to a limit for each day."""

    def __init__(self, per_hour: dict[Size, int], per_day: int):
        self.per_hour, self.per_day = per_hour, per_day

    def cents(self, size: Size, seconds: float) -> int:
        days, rest = divmod(seconds, 86_400)
        hours = max(math.ceil(rest / 3600), 0 if days else 1)
        return int(days) * self.per_day + min(hours * self.per_hour[size], self.per_day)
#endregion


#region lot
class Full(Exception):
    pass


class ParkingLot:
    def __init__(self, spots: list[Spot], pricing: Pricing, now: Callable[[], float]):
        self._free: dict[Size, list[Spot]] = {s: [] for s in Size}
        for spot in spots:
            heapq.heappush(self._free[spot.size], spot)  # the nearest one is always on top
        self._tickets: dict[int, Ticket] = {}
        self._inside: set[str] = set()
        self._pricing, self._now = pricing, now
        self._numbers, self._lock = itertools.count(1), threading.Lock()

    def enter(self, vehicle: Vehicle) -> Ticket:
        with self._lock:  # two barriers may ask at the same moment
            if vehicle.plate in self._inside:
                raise ValueError(f"{vehicle.plate} is already inside")
            for size in Size:  # the smallest that fits, so that large ones stay free
                if size >= vehicle.size and self._free[size]:
                    spot = heapq.heappop(self._free[size])
                    ticket = Ticket(next(self._numbers), vehicle, spot, self._now())
                    self._tickets[ticket.id] = ticket
                    self._inside.add(vehicle.plate)
                    return ticket
            raise Full(f"no spot for {vehicle.plate}")

    def leave(self, ticket_id: int) -> int:
        with self._lock:
            ticket = self._tickets.pop(ticket_id, None)
            if ticket is None:
                raise KeyError(f"ticket {ticket_id} is unknown or was already used")
            self._inside.remove(ticket.vehicle.plate)
            heapq.heappush(self._free[ticket.spot.size], ticket.spot)
        return self._pricing.cents(ticket.vehicle.size, self._now() - ticket.since)

    def free(self) -> dict[Size, int]:
        with self._lock:
            return {size: len(spots) for size, spots in self._free.items()}
#endregion
