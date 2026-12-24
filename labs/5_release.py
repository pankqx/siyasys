"""Level 5: a release that notices its own mistake.

Run it:  python 5_release.py
The new version fails for 4% of requests. We compare sending everybody to it at once with doing it in steps.
Numbers need 45 seconds to reach the dashboard, as in real life.
"""
import random

SECONDS, PER_SECOND, DELAY = 600, 200, 45
OLD, NEW = 0.001, 0.04  # share of requests that fail


class Window:
    """Counts requests and errors over 30 seconds, as the dashboard shows them: a little late."""

    def __init__(self):
        self.rows = []

    def add(self, requests, errors):
        self.rows = (self.rows + [(requests, errors)])[-(30 + DELAY):]

    def rate(self):
        shown = self.rows[:-DELAY]
        requests = sum(r for r, _ in shown)
        return (sum(e for _, e in shown) / requests if requests else 0.0), requests


def release(steps, guard, seed=3):
    """steps: list of (second, share of traffic for the new version)."""
    dice, old, new = random.Random(seed), Window(), Window()
    share, failed, stopped = 0.0, 0, None
    for second in range(SECONDS):
        if stopped is None:
            share = [s for at, s in steps if at <= second][-1]
        to_new = sum(dice.random() < share for _ in range(PER_SECOND))
        bad_new = sum(dice.random() < NEW for _ in range(to_new))
        bad_old = sum(dice.random() < OLD for _ in range(PER_SECOND - to_new))
        new.add(to_new, bad_new)
        old.add(PER_SECOND - to_new, bad_old)
        failed += bad_new
        if guard and stopped is None:
            rate, seen = new.rate()
            # enough evidence, and clearly worse than the old version at the same moment
            if seen >= 200 and rate > 0.01 and rate > 3 * old.rate()[0]:
                stopped, share = second, 0.0
    return failed, stopped


if __name__ == "__main__":
    plans = [
        ("everybody at once, nobody looks", [(0, 1.0)], False),
        ("everybody at once, with a guard", [(0, 1.0)], True),
        ("1%, 10%, 50%, 100%, with a guard", [(0, 0.01), (120, 0.1), (240, 0.5), (360, 1.0)], True),
    ]
    for name, steps, guard in plans:
        failed, stopped = release(steps, guard)
        end = f"stopped after {stopped} s" if stopped is not None else "never stopped"
        print(f"{name:34} {failed:5} people saw an error of the new version   {end}")
