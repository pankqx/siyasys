"""Level 7: ask a simulation before you build.

Run it:  python 7_simulate.py
One page needs answers from 50 machines at once. Each is quick, but 1 time in 100 it takes a second.
What does the page feel like, and what helps?
"""
import heapq
import random


def one_answer(dice):
    """Milliseconds for one machine: usually about 10, sometimes 1,000."""
    return 1000.0 if dice.random() < 0.01 else dice.uniform(5, 15)


def percentile(values, p):
    return sorted(values)[int(len(values) * p / 100)]


def pages(hedge_after=None, machines=50, times=20_000, seed=1):
    dice, results, extra = random.Random(seed), [], 0
    for _ in range(times):
        slowest = 0.0
        for _ in range(machines):
            t = one_answer(dice)
            if hedge_after is not None and t > hedge_after:  # still nothing? ask a second machine too
                extra += 1
                t = min(t, hedge_after + one_answer(dice))
            slowest = max(slowest, t)
        results.append(slowest)
    return results, extra / (times * machines)


def queue(load, servers=4, jobs=800_000, seed=1):
    """Average waiting time, in units of one job, when `servers` are busy for `load` of the time."""
    dice, free, now, waited = random.Random(seed), [0.0] * servers, 0.0, 0.0
    for _ in range(jobs):
        now += dice.expovariate(load * servers)
        start = max(now, heapq.heappop(free))
        waited += start - now
        heapq.heappush(free, start + dice.expovariate(1.0))
    return waited / jobs


if __name__ == "__main__":
    for name, hedge in [("ask 50 machines and wait", None), ("ask a second one after 20 ms", 20)]:
        times, extra = pages(hedge)
        slow = sum(t >= 1000 for t in times) / len(times)
        print(f"{name:30} half of the pages under {percentile(times, 50):6.0f} ms   slow pages {slow:6.1%}   extra requests {extra:.1%}")
    print()
    for load in (0.5, 0.7, 0.8, 0.9, 0.95):
        print(f"4 servers, {load:.0%} busy: a job waits {queue(load):5.2f} times as long as it takes")
