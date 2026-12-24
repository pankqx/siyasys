"""A logging library: levels, targets, formats, and a writer that never makes the program wait."""
from __future__ import annotations

import json
import queue
import threading
import time
from dataclasses import dataclass, field
from enum import IntEnum
from typing import Callable, Protocol


#region core
class Level(IntEnum):
    DEBUG = 10
    INFO = 20
    WARNING = 30
    ERROR = 40


@dataclass(frozen=True)
class Record:
    at: float
    level: Level
    logger: str
    text: str
    facts: dict = field(default_factory=dict)


class Target(Protocol):
    def write(self, record: Record) -> None: ...


def as_line(r: Record) -> str:
    facts = "".join(f" {k}={v}" for k, v in r.facts.items())
    return f"{r.at:.0f} {r.level.name:7} {r.logger}: {r.text}{facts}"


def as_json(r: Record) -> str:
    return json.dumps({"at": r.at, "level": r.level.name, "logger": r.logger, "text": r.text, **r.facts})


class Lines:
    """Writes to anything that takes a line of text: print, a file, a list in a test."""

    def __init__(self, out: Callable[[str], object], form: Callable[[Record], str] = as_line, least: Level = Level.DEBUG):
        self.out, self.form, self.least = out, form, least

    def write(self, record: Record) -> None:
        if record.level >= self.least:
            self.out(self.form(record))
#endregion


#region logger
class Logger:
    """`shop.payment` inherits its level and targets from `shop`, unless it has its own."""

    def __init__(self, name: str = "", parent: Logger | None = None, now: Callable[[], float] = time.time):
        self.name, self.parent, self._now = name, parent, now
        self.level: Level | None = None if parent else Level.INFO
        self.targets: list[Target] = []
        self._children: dict[str, Logger] = {}
        self._lock = threading.Lock()

    def child(self, name: str) -> Logger:
        with self._lock:  # the same name always gives the same logger
            if name not in self._children:
                self._children[name] = Logger(f"{self.name}.{name}".lstrip("."), self, self._now)
            return self._children[name]

    def _level(self) -> Level:
        return self.level if self.level is not None else self.parent._level()

    def log(self, level: Level, text: str, **facts) -> None:
        if level < self._level():
            return  # the common case must cost almost nothing
        record = Record(self._now(), level, self.name, text, facts)
        logger: Logger | None = self
        while logger:
            for target in logger.targets:
                target.write(record)
            logger = logger.parent

    def info(self, text: str, **facts) -> None:
        self.log(Level.INFO, text, **facts)

    def error(self, text: str, **facts) -> None:
        self.log(Level.ERROR, text, **facts)
#endregion


#region background
class InBackground:
    """Puts records into a queue. One thread writes them. If the queue is full, it counts what it drops."""

    def __init__(self, inner: Target, size: int = 10_000):
        self.inner, self.dropped = inner, 0
        self._queue: queue.Queue = queue.Queue(size)
        self._thread = threading.Thread(target=self._work, daemon=True)
        self._thread.start()

    def write(self, record: Record) -> None:
        try:
            self._queue.put_nowait(record)
        except queue.Full:
            self.dropped += 1  # better a missing line than a shop that stands still

    def _work(self) -> None:
        while (record := self._queue.get()) is not None:
            try:
                self.inner.write(record)
            except Exception:
                self.dropped += 1  # a broken disk must not end the thread

    def close(self) -> None:
        """Write out what is left, and then stop."""
        self._queue.put(None)
        self._thread.join()
#endregion
