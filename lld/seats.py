"""Cinema seats: several people choose at once, and nobody gets half of a pair."""
from __future__ import annotations

import threading
from dataclasses import dataclass, field
from typing import Callable


#region show
class Taken(Exception):
    def __init__(self, seats: list[str]):
        super().__init__(f"no longer free: {', '.join(seats)}")
        self.seats = seats


@dataclass
class Hold:
    person: str
    until: float


@dataclass
class Show:
    title: str
    seats: frozenset[str]
    now: Callable[[], float]
    hold_seconds: int = 480
    _held: dict[str, Hold] = field(default_factory=dict)
    _sold: dict[str, str] = field(default_factory=dict)
    _lock: threading.Lock = field(default_factory=threading.Lock)  # one for each show, not one for the whole cinema

    def _free_for(self, seat: str, person: str) -> bool:
        hold = self._held.get(seat)
        return seat not in self._sold and (hold is None or hold.until <= self.now() or hold.person == person)

    def hold(self, person: str, wanted: set[str]) -> float:
        """All of them or none. Returns until when the seats are kept."""
        if not wanted or not wanted <= self.seats:
            raise ValueError("unknown seats")
        with self._lock:
            gone = sorted(s for s in wanted if not self._free_for(s, person))
            if gone:
                raise Taken(gone)
            until = self.now() + self.hold_seconds
            for seat in wanted:
                self._held[seat] = Hold(person, until)
            return until

    def buy(self, person: str, wanted: set[str]) -> None:
        """Call this when the payment has succeeded."""
        with self._lock:
            lost = sorted(s for s in wanted if (h := self._held.get(s)) is None or h.person != person or h.until <= self.now())
            if lost:
                raise Taken(lost)
            for seat in wanted:
                del self._held[seat]
                self._sold[seat] = person

    def free(self) -> set[str]:
        with self._lock:
            return {s for s in self.seats if self._free_for(s, "")}
#endregion
