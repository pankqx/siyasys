"""Lifts in a building: each follows its direction, and a dispatcher chooses who comes."""
from __future__ import annotations

from dataclasses import dataclass, field
from enum import IntEnum
from typing import Protocol


#region lift
class Way(IntEnum):
    DOWN = -1
    STILL = 0
    UP = 1


@dataclass
class Lift:
    name: str
    floor: int = 0
    way: Way = Way.STILL
    stops: set[int] = field(default_factory=set)

    def add(self, floor: int) -> None:
        self.stops.add(floor)

    def step(self) -> int | None:
        """One tick of the clock: open the door here, or travel one floor. Returns the floor where the door opened."""
        if self.floor in self.stops:
            self.stops.remove(self.floor)
            return self.floor
        if not self.stops:
            self.way = Way.STILL
            return None
        above = any(s > self.floor for s in self.stops)
        below = any(s < self.floor for s in self.stops)
        ahead = {Way.UP: above, Way.DOWN: below, Way.STILL: False}[self.way]
        if not ahead:  # go on while anybody is waiting there, and only then turn round
            self.way = Way.UP if above else Way.DOWN
        self.floor += self.way
        return None
#endregion


#region dispatch
@dataclass(frozen=True)
class Call:
    floor: int
    way: Way


class Dispatcher(Protocol):
    def choose(self, lifts: list[Lift], call: Call) -> Lift: ...


class Nearest:
    def choose(self, lifts: list[Lift], call: Call) -> Lift:
        return min(lifts, key=lambda lift: abs(lift.floor - call.floor))


class OnTheWay:
    """Prefers a lift that passes by anyway. Others count the detour they have to make first."""

    def __init__(self, floors: int):
        self.floors = floors

    def cost(self, lift: Lift, call: Call) -> int:
        distance = abs(lift.floor - call.floor)
        if lift.way is Way.STILL:
            return distance
        ahead = (call.floor - lift.floor) * lift.way >= 0
        if ahead and lift.way is call.way:
            return distance + len(lift.stops)
        return distance + self.floors + len(lift.stops)

    def choose(self, lifts: list[Lift], call: Call) -> Lift:
        return min(lifts, key=lambda lift: self.cost(lift, call))


class Building:
    def __init__(self, lifts: list[Lift], dispatcher: Dispatcher, floors: int):
        self.lifts, self.dispatcher, self.floors = lifts, dispatcher, floors

    def call(self, floor: int, way: Way) -> Lift:
        if not 0 <= floor < self.floors:
            raise ValueError(f"there is no floor {floor}")
        lift = self.dispatcher.choose(self.lifts, Call(floor, way))
        lift.add(floor)
        return lift

    def tick(self) -> list[tuple[str, int]]:
        return [(lift.name, floor) for lift in self.lifts if (floor := lift.step()) is not None]
#endregion
