"""Level 3: a small database that survives a crash in the middle of a write.

Run it:  python 3_store.py
Every change is added to the end of a file. An index in memory knows where each key's newest value is.
"""
import os
import struct
import tempfile
import zlib

HEAD = struct.Struct(">III")  # checksum, length of the key, length of the value
DELETED = 0xFFFFFFFF


class Store:
    def __init__(self, path):
        self.path, self.index = path, {}
        self.file = open(path, "a+b")
        self._recover()

    def _recover(self):
        """Read the log from the beginning. Stop at the first damaged entry and cut it off."""
        self.file.seek(0)
        good = 0
        while len(head := self.file.read(HEAD.size)) == HEAD.size:
            check, k, v = HEAD.unpack(head)
            body = self.file.read(k + (0 if v == DELETED else v))
            if len(body) < k + (0 if v == DELETED else v) or zlib.crc32(head[4:] + body) != check:
                break
            key = body[:k].decode()
            if v == DELETED:
                self.index.pop(key, None)
            else:
                self.index[key] = (good + HEAD.size + k, v)
            good += HEAD.size + len(body)
        self.lost = os.path.getsize(self.path) - good
        self.file.truncate(good)
        self.end = good

    def _append(self, key, value):
        k, v = key.encode(), b"" if value is None else value.encode()
        rest = struct.pack(">II", len(k), DELETED if value is None else len(v)) + k + v
        self.file.write(struct.pack(">I", zlib.crc32(rest)) + rest)
        self.file.flush()
        os.fsync(self.file.fileno())  # only now is it really on the disk
        start, self.end = self.end, self.end + 4 + len(rest)
        return start + HEAD.size + len(k), len(v)

    def set(self, key, value):
        self.index[key] = self._append(key, value)

    def delete(self, key):
        if key in self.index:
            self._append(key, None)
            del self.index[key]

    def get(self, key):
        if key not in self.index:
            return None
        position, length = self.index[key]
        self.file.seek(position)
        return self.file.read(length).decode()

    def compact(self):
        """Write only what still counts into a new file, and swap the two in a single step."""
        other = self.path + ".new"
        if os.path.exists(other):
            os.remove(other)  # left over from a crash
        fresh = Store(other)
        for key in self.index:
            fresh.set(key, self.get(key))
        fresh.file.close()
        self.file.close()
        os.replace(other, self.path)
        self.__init__(self.path)


if __name__ == "__main__":
    path = os.path.join(tempfile.mkdtemp(), "shop.log")
    store = Store(path)
    for n in range(500):
        store.set("stock:tea", str(500 - n))
    store.set("stock:cups", "12")
    store.set("stock:spoons", "7")
    store.delete("stock:spoons")
    print("tea:", store.get("stock:tea"), "  cups:", store.get("stock:cups"), "  spoons:", store.get("stock:spoons"))
    print("file:", os.path.getsize(path), "bytes for 2 keys")
    store.file.close()

    with open(path, "ab") as f:  # the power fails in the middle of a write
        f.write(b"\x12\x34\x56\x78\x00\x00\x00\x09\x00\x00")
    store = Store(path)
    print("after the crash: threw away", store.lost, "damaged bytes, tea is still", store.get("stock:tea"))

    store.compact()
    print("after tidying up:", os.path.getsize(path), "bytes, tea is still", store.get("stock:tea"))
    store.file.close()
