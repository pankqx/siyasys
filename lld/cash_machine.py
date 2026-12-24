"""A cash machine: a session with steps, a chain of note boxes, and a bank that may not answer."""
from __future__ import annotations

from dataclasses import dataclass
from enum import Enum, auto
from typing import Protocol


#region dispenser
class NoteBox:
    """Takes what it can, and passes the rest to the next box."""

    def __init__(self, note: int, count: int, next_box: NoteBox | None = None):
        self.note, self.count, self.next_box = note, count, next_box

    def plan(self, amount: int) -> dict[int, int] | None:
        """Which notes would be given? None if it cannot be done. Nothing changes yet."""
        for n in range(min(self.count, amount // self.note), -1, -1):  # fewer of ours, if the rest does not work out
            rest = amount - n * self.note
            others = {} if rest == 0 else self.next_box.plan(rest) if self.next_box else None
            if others is not None:
                return {self.note: n, **others} if n else others
        return None

    def take(self, notes: dict[int, int]) -> None:
        self.count -= notes.get(self.note, 0)
        if self.next_box:
            self.next_box.take(notes)
#endregion


#region bank
class Declined(Exception):
    pass


class Bank(Protocol):
    def check_pin(self, card: str, pin: str) -> bool: ...
    def reserve(self, card: str, cents: int, key: str) -> None: ...
    def confirm(self, key: str) -> None: ...
    def release(self, key: str) -> None: ...
#endregion


#region session
class Step(Enum):
    READY = auto()
    CARD_IN = auto()
    SIGNED_IN = auto()


class Jammed(Exception):
    pass


@dataclass
class CashMachine:
    bank: Bank
    boxes: NoteBox
    motor: "Motor"
    step: Step = Step.READY
    card: str = ""
    wrong: int = 0
    counter: int = 0

    def _need(self, step: Step) -> None:
        if self.step is not step:
            raise ValueError(f"not possible now: {self.step.name}")

    def insert(self, card: str) -> None:
        self._need(Step.READY)
        self.card, self.wrong, self.step = card, 0, Step.CARD_IN

    def enter_pin(self, pin: str) -> bool:
        self._need(Step.CARD_IN)
        if self.bank.check_pin(self.card, pin):
            self.step = Step.SIGNED_IN
            return True
        self.wrong += 1
        if self.wrong == 3:
            self.eject()
        return False

    def withdraw(self, amount: int) -> dict[int, int]:
        self._need(Step.SIGNED_IN)
        notes = self.boxes.plan(amount)  # 1. can we pay it out at all?
        if amount <= 0 or notes is None:
            raise ValueError(f"cannot give {amount}")
        self.counter += 1
        key = f"machine-7:{self.counter}"
        self.bank.reserve(self.card, amount * 100, key)  # 2. may raise Declined
        try:
            self.motor.give(notes)  # 3. the moment that cannot be undone
        except Jammed:
            self.bank.release(key)
            raise
        self.boxes.take(notes)
        self.bank.confirm(key)  # 4. now the booking is final
        return notes

    def eject(self) -> str:
        card, self.card, self.step = self.card, "", Step.READY
        return card


class Motor(Protocol):
    def give(self, notes: dict[int, int]) -> None: ...
#endregion
