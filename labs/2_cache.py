"""Level 2: an LRU cache with expiry, and the crowd that breaks a simple one.

Run it:  python 2_cache.py
"""
import threading
import time


class Node:
    __slots__ = ("key", "value", "until", "before", "after")


class Cache:
    """A dictionary finds a node at once. A chained list remembers which was used last."""

    def __init__(self, size, seconds):
        self.size, self.seconds, self.nodes = size, seconds, {}
        self.first, self.last = Node(), Node()  # two empty ends, so that no case is special
        self.first.after, self.last.before = self.last, self.first
        self.lock, self.busy = threading.Lock(), {}

    def _take_out(self, node):
        node.before.after, node.after.before = node.after, node.before

    def _put_first(self, node):
        node.before, node.after = self.first, self.first.after
        self.first.after.before = node
        self.first.after = node

    def _get(self, key):
        node = self.nodes.get(key)
        if node is None:
            return None
        self._take_out(node)
        if node.until < time.monotonic():
            del self.nodes[key]
            return None
        self._put_first(node)
        return node

    def _set(self, key, value):
        if key in self.nodes:
            self._take_out(self.nodes.pop(key))
        elif len(self.nodes) == self.size:
            oldest = self.last.before
            self._take_out(oldest)
            del self.nodes[oldest.key]
        node = Node()
        node.key, node.value, node.until = key, value, time.monotonic() + self.seconds
        self.nodes[key] = node
        self._put_first(node)

    def simple(self, key, load):
        """Look, and on a miss everybody goes to the database."""
        with self.lock:
            node = self._get(key)
        if node:
            return node.value
        value = load(key)
        with self.lock:
            self._set(key, value)
        return value

    def together(self, key, load):
        """Look, and on a miss only the first goes. The others wait for what it brings."""
        with self.lock:
            node = self._get(key)
            if node:
                return node.value
            trip = self.busy.get(key)
            leader = trip is None
            if leader:
                trip = self.busy[key] = {"done": threading.Event()}
        if not leader:
            trip["done"].wait()
            if "error" in trip:
                raise trip["error"]
            return trip["value"]
        try:
            trip["value"] = load(key)
            with self.lock:
                self._set(key, trip["value"])
        except Exception as error:
            trip["error"] = error
            raise
        finally:
            with self.lock:
                del self.busy[key]
            trip["done"].set()
        return trip["value"]


class Database:
    def __init__(self):
        self.calls, self.lock = 0, threading.Lock()

    def load(self, key):
        with self.lock:
            self.calls += 1
        time.sleep(0.05)
        return f"row {key}"


def crowd(way):
    cache, db = Cache(100, 60), Database()
    people = [threading.Thread(target=getattr(cache, way), args=("front page", db.load)) for _ in range(200)]
    for p in people: p.start()
    for p in people: p.join()
    return db.calls


if __name__ == "__main__":
    cache, db = Cache(size=2, seconds=60), Database()
    for key in ["a", "b", "a", "c", "a", "b"]:
        before = db.calls
        cache.simple(key, db.load)
        print(f"ask for {key}: {'from the database' if db.calls > before else 'from the cache'}")
    print()
    print(f"200 people, empty cache, simple way:   {crowd('simple')} trips to the database")
    print(f"200 people, empty cache, together:     {crowd('together')} trip to the database")
