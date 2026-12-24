"""Runs tasks later, or again and again, on a few threads."""
from __future__ import annotations

import heapq
import itertools
import threading
import time
from dataclasses import dataclass, field
from typing import Callable


#region scheduler
@dataclass(order=True)
class Task:
    due: float
    number: int  # two tasks at the same moment: first come, first served
    work: Callable[[], object] = field(compare=False)
    every: float | None = field(compare=False, default=None)
    cancelled: bool = field(compare=False, default=False)


class Scheduler:
    def __init__(self, workers: int = 2, on_error: Callable[[Exception], object] = lambda error: None):
        self._heap: list[Task] = []
        self._numbers, self._changed, self._stopped = itertools.count(), threading.Condition(), False
        self._on_error = on_error
        self._threads = [threading.Thread(target=self._run, daemon=True) for _ in range(workers)]
        for t in self._threads:
            t.start()

    def after(self, seconds: float, work: Callable[[], object], every: float | None = None) -> Task:
        task = Task(time.monotonic() + seconds, next(self._numbers), work, every)
        with self._changed:
            if self._stopped:
                raise RuntimeError("the scheduler has stopped")
            heapq.heappush(self._heap, task)
            self._changed.notify()  # it may be due earlier than what everybody is waiting for
        return task

    def cancel(self, task: Task) -> None:
        task.cancelled = True  # it stays in the heap and is thrown away when its time comes

    def _next(self) -> Task | None:
        with self._changed:
            while not self._stopped:
                if self._heap and self._heap[0].cancelled:
                    heapq.heappop(self._heap)
                elif not self._heap:
                    self._changed.wait()
                elif (wait := self._heap[0].due - time.monotonic()) > 0:
                    self._changed.wait(wait)  # sleeps until it is time, or until something earlier arrives
                else:
                    return heapq.heappop(self._heap)
            return None

    def _run(self) -> None:
        while (task := self._next()) is not None:
            try:
                task.work()  # outside the lock, or everybody would wait for it
            except Exception as error:
                self._on_error(error)
            if task.every is not None and not task.cancelled:
                with self._changed:
                    task.due = max(task.due + task.every, time.monotonic())
                    heapq.heappush(self._heap, task)
                    self._changed.notify()

    def stop(self) -> None:
        with self._changed:
            self._stopped = True
            self._changed.notify_all()
        for t in self._threads:
            t.join()
#endregion
