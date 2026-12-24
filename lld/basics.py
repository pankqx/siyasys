"""Small examples for the first lessons of low-level design. Every piece here is tested in test_lld.py."""
from __future__ import annotations

import threading
import time
from abc import ABC, abstractmethod
from collections import deque
from dataclasses import dataclass, field
from enum import Enum
from typing import Callable, Protocol


#region account
class NotEnoughMoney(Exception):
    pass


class Account:
    """The balance can only change through methods that keep the rules."""

    def __init__(self, owner: str):
        self.owner = owner
        self._cents = 0  # the underscore says: hands off, use the methods

    @property
    def cents(self) -> int:
        return self._cents

    def deposit(self, cents: int) -> None:
        if cents <= 0:
            raise ValueError("a deposit must be more than zero")
        self._cents += cents

    def withdraw(self, cents: int) -> None:
        if cents <= 0:
            raise ValueError("a withdrawal must be more than zero")
        if cents > self._cents:
            raise NotEnoughMoney(f"{self.owner} has {self._cents}, wanted {cents}")
        self._cents -= cents
#endregion


#region values
class Size(Enum):
    SMALL = 1
    MEDIUM = 2
    LARGE = 3


@dataclass(frozen=True)
class Money:
    """A value: two with the same content are the same, and it never changes."""
    cents: int
    currency: str = "EUR"

    def __add__(self, other: Money) -> Money:
        if self.currency != other.currency:
            raise ValueError("cannot add different currencies")
        return Money(self.cents + other.cents, self.currency)
#endregion


#region composition
class Engine(Protocol):
    def range_km(self) -> int: ...


class Petrol:
    def __init__(self, litres: float):
        self.litres = litres

    def range_km(self) -> int:
        return int(self.litres * 15)


class Battery:
    def __init__(self, kwh: float):
        self.kwh = kwh

    def range_km(self) -> int:
        return int(self.kwh * 6)


class Car:
    """A car HAS engines. A hybrid needs no new class, only two of them."""

    def __init__(self, *engines: Engine):
        self.engines = engines

    def range_km(self) -> int:
        return sum(e.range_km() for e in self.engines)
#endregion


#region injection
class Sender(Protocol):
    def send(self, to: str, text: str) -> None: ...


class Email:
    def send(self, to: str, text: str) -> None:
        print(f"email to {to}: {text}")  # here the real service would be called


class Remembering:
    """For tests: sends nothing, and remembers everything."""

    def __init__(self):
        self.sent: list[tuple[str, str]] = []

    def send(self, to: str, text: str) -> None:
        self.sent.append((to, text))


class Shop:
    def __init__(self, sender: Sender):  # it is given a sender and does not choose one
        self.sender = sender

    def order(self, customer: str, item: str) -> None:
        self.sender.send(customer, f"Thank you, your {item} is on its way")
#endregion


#region open_closed
class Discount(Protocol):
    def off(self, cents: int) -> int: ...


class Percent:
    def __init__(self, percent: int):
        self.percent = percent

    def off(self, cents: int) -> int:
        return cents * self.percent // 100


class FreeAbove:
    """Takes a fixed amount off large orders."""

    def __init__(self, limit: int, amount: int):
        self.limit, self.amount = limit, amount

    def off(self, cents: int) -> int:
        return self.amount if cents >= self.limit else 0


def price(cents: int, discounts: list[Discount]) -> int:
    """New kinds of discount never touch this function."""
    return max(0, cents - max((d.off(cents) for d in discounts), default=0))
#endregion


#region factory
class Shape(Protocol):
    def area(self) -> float: ...


@dataclass
class Square:
    side: float

    def area(self) -> float:
        return self.side ** 2


@dataclass
class Circle:
    radius: float

    def area(self) -> float:
        return 3.14159 * self.radius ** 2


SHAPES: dict[str, Callable[[dict], Shape]] = {
    "square": lambda d: Square(d["side"]),
    "circle": lambda d: Circle(d["radius"]),
}


def shape_from(data: dict) -> Shape:
    """The only place that knows which name belongs to which class."""
    try:
        return SHAPES[data["kind"]](data)
    except KeyError as missing:
        raise ValueError(f"unknown or incomplete shape: {data}") from missing
#endregion


#region builder
@dataclass(frozen=True)
class Report:
    title: str
    rows: tuple[str, ...]
    landscape: bool


class ReportBuilder:
    """Collects the parts step by step, and checks everything at the end."""

    def __init__(self, title: str):
        self._title, self._rows, self._landscape = title, [], False

    def row(self, text: str) -> ReportBuilder:
        self._rows.append(text)
        return self  # so that calls can be chained

    def landscape(self) -> ReportBuilder:
        self._landscape = True
        return self

    def build(self) -> Report:
        if not self._rows:
            raise ValueError("a report needs at least one row")
        return Report(self._title, tuple(self._rows), self._landscape)
#endregion


#region decorator
class Store(Protocol):
    def get(self, key: str) -> str: ...


class SlowStore:
    def __init__(self):
        self.asked = 0

    def get(self, key: str) -> str:
        self.asked += 1
        return f"value of {key}"


class Cached:
    """Looks like a store, and has a store inside."""

    def __init__(self, inner: Store):
        self.inner, self.known = inner, {}

    def get(self, key: str) -> str:
        if key not in self.known:
            self.known[key] = self.inner.get(key)
        return self.known[key]


class Counted:
    def __init__(self, inner: Store):
        self.inner, self.calls = inner, 0

    def get(self, key: str) -> str:
        self.calls += 1
        return self.inner.get(key)
#endregion


#region adapter
class OldThermometer:
    """Bought from another company. We cannot change it."""

    def read_fahrenheit(self) -> float:
        return 98.6


class Thermometer(Protocol):
    def celsius(self) -> float: ...


class OldThermometerAdapter:
    def __init__(self, old: OldThermometer):
        self.old = old

    def celsius(self) -> float:
        return round((self.old.read_fahrenheit() - 32) * 5 / 9, 1)
#endregion


#region observer
class Stock:
    """Knows that somebody wants to hear about changes, but not who."""

    def __init__(self):
        self._count: dict[str, int] = {}
        self._listeners: list[Callable[[str, int], None]] = []

    def on_change(self, listener: Callable[[str, int], None]) -> Callable[[], None]:
        self._listeners.append(listener)
        return lambda: self._listeners.remove(listener)  # call this to stop listening

    def set(self, item: str, count: int) -> None:
        self._count[item] = count
        for listener in list(self._listeners):  # a copy, because a listener may unsubscribe
            listener(item, count)
#endregion


#region command
class Text:
    def __init__(self):
        self.content = ""


class Command(ABC):
    @abstractmethod
    def do(self) -> None: ...

    @abstractmethod
    def undo(self) -> None: ...


class Write(Command):
    def __init__(self, text: Text, more: str):
        self.text, self.more = text, more

    def do(self) -> None:
        self.text.content += self.more

    def undo(self) -> None:
        self.text.content = self.text.content[: -len(self.more)] if self.more else self.text.content


class History:
    def __init__(self):
        self._done: list[Command] = []
        self._undone: list[Command] = []

    def run(self, command: Command) -> None:
        command.do()
        self._done.append(command)
        self._undone.clear()  # after something new, the old future is gone

    def undo(self) -> None:
        if self._done:
            command = self._done.pop()
            command.undo()
            self._undone.append(command)

    def redo(self) -> None:
        if self._undone:
            command = self._undone.pop()
            command.do()
            self._done.append(command)
#endregion


#region race
class UnsafeCounter:
    def __init__(self):
        self.value = 0

    def add(self) -> None:
        seen = self.value
        time.sleep(0)  # another thread may take over exactly here
        self.value = seen + 1


class SafeCounter:
    def __init__(self):
        self.value = 0
        self._lock = threading.Lock()

    def add(self) -> None:
        with self._lock:
            self.value += 1
#endregion


#region bounded_queue
class BoundedQueue:
    """Producers wait while it is full, and consumers wait while it is empty."""

    def __init__(self, size: int):
        self.size, self._items = size, deque()
        self._changed = threading.Condition()

    def put(self, item) -> None:
        with self._changed:
            while len(self._items) == self.size:  # while, not if: check again after waking up
                self._changed.wait()
            self._items.append(item)
            self._changed.notify_all()

    def get(self):
        with self._changed:
            while not self._items:
                self._changed.wait()
            item = self._items.popleft()
            self._changed.notify_all()
            return item
#endregion


#region transfer
class SharedAccount:
    _next = 0

    def __init__(self, cents: int):
        SharedAccount._next += 1
        self.number, self.cents, self.lock = SharedAccount._next, cents, threading.Lock()


def transfer(source: SharedAccount, target: SharedAccount, cents: int) -> bool:
    """Always lock the smaller number first. Then two transfers can never block each other."""
    if source is target:
        return True
    first, second = sorted((source, target), key=lambda a: a.number)
    with first.lock, second.lock:
        if source.cents < cents:
            return False
        source.cents -= cents
        target.cents += cents
        return True
#endregion


#region clock
@dataclass
class Session:
    """The time comes from outside, so a test does not have to wait for 30 minutes."""
    now: Callable[[], float] = time.monotonic
    minutes: int = 30
    _last: float = field(init=False)

    def __post_init__(self):
        self._last = self.now()

    def touch(self) -> None:
        self._last = self.now()

    def expired(self) -> bool:
        return self.now() - self._last > self.minutes * 60
#endregion
