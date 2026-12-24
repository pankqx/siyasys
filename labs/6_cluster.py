"""Level 6: a key-value store on five machines that keeps working while one of them is down.

Run it:  python 6_cluster.py
A hash ring chooses three machines for each key. Writing needs two of them, reading asks two.
"""
import bisect
import hashlib

COPIES, WRITE, READ, POINTS = 3, 2, 2, 100


def place(text):
    return int.from_bytes(hashlib.sha256(text.encode()).digest()[:8], "big")


class Machine:
    def __init__(self, name):
        self.name, self.up, self.data, self.notes = name, True, {}, []

    def put(self, key, version, value):
        if version > self.data.get(key, (0, None))[0]:
            self.data[key] = (version, value)


class Cluster:
    def __init__(self, names):
        self.machines = {n: Machine(n) for n in names}
        self.ring = sorted((place(f"{n}#{i}"), n) for n in names for i in range(POINTS))
        self.clock = 0  # one counter for all: real systems use version vectors here

    def owners(self, key):
        """All machines in the order in which the ring meets them. The first three own the key."""
        start, order = bisect.bisect(self.ring, (place(key), "")), []
        for i in range(len(self.ring)):
            name = self.ring[(start + i) % len(self.ring)][1]
            if name not in order:
                order.append(name)
        return [self.machines[n] for n in order]

    def put(self, key, value):
        order, done = self.owners(key), 0
        spare = [m for m in order[COPIES:] if m.up]
        self.clock += 1
        for owner in order[:COPIES]:
            if owner.up:
                owner.put(key, self.clock, value)
                done += 1
            elif spare:  # a neighbour keeps it, with a note saying for whom
                spare.pop(0).notes.append((owner.name, key, self.clock, value))
                done += 1
        if done < WRITE:
            raise RuntimeError("too few machines, refusing to write")

    def get(self, key):
        up = [m for m in self.owners(key)[:COPIES] if m.up][:READ]
        if len(up) < READ:
            raise RuntimeError("too few machines, refusing to read")
        version, value = max((m.data.get(key, (0, None)) for m in up), key=lambda x: x[0])
        for m in up:
            m.put(key, version, value)  # repair whoever was behind
        return value

    def back(self, name):
        """The machine returns, and the neighbours deliver what they have kept for it."""
        self.machines[name].up, delivered = True, 0
        for m in self.machines.values():
            mine = [n for n in m.notes if n[0] == name]
            m.notes = [n for n in m.notes if n[0] != name]
            for _, key, version, value in mine:
                self.machines[name].put(key, version, value)
                delivered += 1
        return delivered


if __name__ == "__main__":
    cluster = Cluster(["Ada", "Bo", "Cy", "Dee", "Eli"])
    for n in range(10_000):
        cluster.put(f"user:{n}", "first")
    print("keys on each machine:", {m.name: len(m.data) for m in cluster.machines.values()})

    cluster.machines["Cy"].up, refused = False, 0
    for n in range(10_000):
        try:
            cluster.put(f"user:{n}", "second")
        except RuntimeError:
            refused += 1
    wrong = sum(cluster.get(f"user:{n}") != "second" for n in range(10_000))
    print("Cy is down. Writes refused:", refused, "  old answers:", wrong)

    old = sum(value == "first" for _, value in cluster.machines["Cy"].data.values())
    print("Cy is back with", old, "old values. Neighbours deliver", cluster.back("Cy"))
    print("old values left on Cy:", sum(value == "first" for _, value in cluster.machines["Cy"].data.values()))

    before = {f"user:{n}": cluster.owners(f"user:{n}")[0].name for n in range(10_000)}
    larger = Cluster(["Ada", "Bo", "Cy", "Dee", "Eli", "Flo"])
    moved = sum(larger.owners(k)[0].name != name for k, name in before.items())
    print(f"A sixth machine joins: {moved / 100:.0f}% of the keys get a new first home")
