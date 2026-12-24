"""A vending machine, built as a set of states."""
from __future__ import annotations

from collections import Counter
from dataclasses import dataclass


#region cash
COINS = (200, 100, 50, 20, 10)


def change_for(amount: int, box: Counter) -> Counter | None:
    """The fewest coins that add up to `amount`, using only what is in the box. None if it is impossible."""
    best: list[Counter | None] = [None] * (amount + 1)
    best[0] = Counter()
    for coin in COINS:
        for _ in range(min(box[coin], amount // coin)):  # one round for each coin that is there
            for total in range(amount, coin - 1, -1):  # from above, so that a coin is used once only
                before = best[total - coin]
                if before is not None and (best[total] is None or before.total() + 1 < best[total].total()):
                    best[total] = before + Counter([coin])
    return best[amount]
#endregion


#region machine
class NotNow(Exception):
    """This button does nothing in the present state."""


@dataclass
class Slot:
    name: str
    price: int
    count: int


class Machine:
    def __init__(self, slots: dict[str, Slot], box: dict[int, int]):
        self.slots, self.box = slots, Counter(box)
        self.paid = Counter()  # what this customer has put in
        self.state: State = Waiting()

    @property
    def credit(self) -> int:
        return sum(coin * n for coin, n in self.paid.items())

    def insert(self, coin: int) -> None:
        self.state = self.state.insert(self, coin)

    def choose(self, code: str) -> tuple[str, Counter]:
        self.state, name, change = self.state.choose(self, code)
        return name, change

    def cancel(self) -> Counter:
        self.state, back = self.state.cancel(self)
        return back
#endregion


#region states
class State:
    """By default, nothing is allowed. Each state opens only its own doors."""

    def insert(self, machine: Machine, coin: int) -> State:
        raise NotNow("no coins, please")

    def choose(self, machine: Machine, code: str) -> tuple[State, str, Counter]:
        raise NotNow("please insert a coin first")

    def cancel(self, machine: Machine) -> tuple[State, Counter]:
        raise NotNow("there is nothing to cancel")


class Waiting(State):
    def insert(self, machine: Machine, coin: int) -> State:
        if coin not in COINS:
            raise ValueError(f"unknown coin: {coin}")
        machine.paid[coin] += 1
        return Paying()


class Paying(Waiting):
    """Someone has put in money. More coins are welcome."""

    def choose(self, machine: Machine, code: str) -> tuple[State, str, Counter]:
        slot = machine.slots.get(code)
        if slot is None or slot.count == 0:
            raise ValueError(f"{code} is empty")
        if machine.credit < slot.price:
            raise ValueError(f"{slot.price - machine.credit} more, please")
        together = machine.box + machine.paid
        change = change_for(machine.credit - slot.price, together)
        if change is None:
            raise ValueError("no change, please pay the exact amount")
        # nothing can go wrong from here on, so now everything changes together
        slot.count -= 1
        machine.box, machine.paid = together - change, Counter()
        return Waiting(), slot.name, change

    def cancel(self, machine: Machine) -> tuple[State, Counter]:
        back, machine.paid = machine.paid, Counter()
        return Waiting(), back


class OutOfOrder(State):
    """The technician sets this one. Every button answers with NotNow."""
#endregion
