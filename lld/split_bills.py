"""Sharing expenses with friends, and paying back with few transfers."""
from __future__ import annotations

import heapq
from collections import defaultdict
from dataclasses import dataclass
from typing import Protocol


#region splits
class Split(Protocol):
    def shares(self, cents: int) -> dict[str, int]: ...


class Equally:
    def __init__(self, *people: str):
        if not people:
            raise ValueError("somebody has to take part")
        self.people = people

    def shares(self, cents: int) -> dict[str, int]:
        each, rest = divmod(cents, len(self.people))
        # 10.00 for three is 3.34 + 3.33 + 3.33. The cents that are left over go to the first ones.
        return {p: each + (i < rest) for i, p in enumerate(self.people)}


class Exactly:
    def __init__(self, amounts: dict[str, int]):
        self.amounts = amounts

    def shares(self, cents: int) -> dict[str, int]:
        if sum(self.amounts.values()) != cents:
            raise ValueError(f"the parts add up to {sum(self.amounts.values())}, not {cents}")
        return dict(self.amounts)


class ByWeight:
    """For example 2 : 1, or percentages. The largest rests get the cents that are left over."""

    def __init__(self, weights: dict[str, int]):
        self.weights = weights

    def shares(self, cents: int) -> dict[str, int]:
        whole = sum(self.weights.values())
        parts = {p: cents * w // whole for p, w in self.weights.items()}
        by_rest = sorted(self.weights, key=lambda p: -(cents * self.weights[p] % whole))
        for p in by_rest[: cents - sum(parts.values())]:
            parts[p] += 1
        return parts
#endregion


#region group
@dataclass(frozen=True)
class Expense:
    what: str
    payer: str
    cents: int
    shares: dict[str, int]


@dataclass(frozen=True)
class Transfer:
    giver: str
    taker: str
    cents: int


class Group:
    def __init__(self):
        self.expenses: list[Expense] = []

    def add(self, what: str, payer: str, cents: int, split: Split) -> None:
        if cents <= 0:
            raise ValueError("an expense must be more than zero")
        self.expenses.append(Expense(what, payer, cents, split.shares(cents)))

    def balances(self) -> dict[str, int]:
        """More than zero: this person gets money. The sum over all is always zero."""
        result: dict[str, int] = defaultdict(int)
        for e in self.expenses:
            result[e.payer] += e.cents
            for person, share in e.shares.items():
                result[person] -= share
        return dict(result)

    def settle(self) -> list[Transfer]:
        """Who owes most pays whoever is owed most, until everybody is even."""
        balances = self.balances()
        takers = [(-b, p) for p, b in balances.items() if b > 0]
        givers = [(b, p) for p, b in balances.items() if b < 0]
        heapq.heapify(takers)
        heapq.heapify(givers)
        transfers = []
        while takers:
            (get, taker), (owe, giver) = heapq.heappop(takers), heapq.heappop(givers)
            cents = min(-get, -owe)
            transfers.append(Transfer(giver, taker, cents))
            if -get > cents:
                heapq.heappush(takers, (get + cents, taker))
            if -owe > cents:
                heapq.heappush(givers, (owe + cents, giver))
        return transfers
#endregion
