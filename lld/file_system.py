"""A file system in memory: folders that contain folders."""
from __future__ import annotations

from typing import Callable, Iterator


#region nodes
class Node:
    def __init__(self, name: str):
        self.name, self.parent = name, None

    @property
    def path(self) -> str:
        if self.parent is None:
            return "/"
        return self.parent.path.rstrip("/") + "/" + self.name

    def size(self) -> int:
        raise NotImplementedError


class File(Node):
    def __init__(self, name: str, content: str = ""):
        super().__init__(name)
        self.content = content

    def size(self) -> int:
        return len(self.content.encode())


class Folder(Node):
    def __init__(self, name: str):
        super().__init__(name)
        self.children: dict[str, Node] = {}

    def size(self) -> int:
        return sum(child.size() for child in self.children.values())  # it does not ask what kind each one is

    def put(self, node: Node) -> None:
        if node.name in self.children:
            raise FileExistsError(f"{self.path} already has {node.name}")
        self.children[node.name], node.parent = node, self

    def take(self, name: str) -> Node:
        node = self.children.pop(name)
        node.parent = None
        return node
#endregion


#region system
class FileSystem:
    def __init__(self):
        self.root = Folder("")

    def find(self, path: str) -> Node:
        node: Node = self.root
        for name in filter(None, path.split("/")):
            if not isinstance(node, Folder):
                raise NotADirectoryError(node.path)
            if name not in node.children:
                raise FileNotFoundError(path)
            node = node.children[name]
        return node

    def _folder(self, path: str) -> Folder:
        node = self.find(path)
        if not isinstance(node, Folder):
            raise NotADirectoryError(path)
        return node

    @staticmethod
    def _cut(path: str) -> tuple[str, str]:
        parent, _, name = path.rstrip("/").rpartition("/")
        if not name:
            raise ValueError("the root has no name")
        return parent, name

    def make_folders(self, path: str) -> Folder:
        """Creates everything that is missing on the way."""
        node = self.root
        for name in filter(None, path.split("/")):
            if name not in node.children:
                node.put(Folder(name))
            node = node.children[name]
            if not isinstance(node, Folder):
                raise NotADirectoryError(node.path)
        return node

    def write(self, path: str, content: str) -> None:
        parent, name = self._cut(path)
        folder = self._folder(parent)
        old = folder.children.get(name)
        if isinstance(old, Folder):
            raise IsADirectoryError(path)
        if old:
            old.content = content
        else:
            folder.put(File(name, content))

    def move(self, source: str, target: str) -> None:
        parent, name = self._cut(source)
        node, into = self.find(source), self._folder(target)
        above: Node | None = into
        while above:  # a folder cannot be moved into itself
            if above is node:
                raise ValueError(f"{target} lies inside {source}")
            above = above.parent
        if name in into.children:
            raise FileExistsError(f"{target} already has {name}")
        into.put(self._folder(parent).take(name))

    def search(self, wanted: Callable[[Node], bool], start: str = "/") -> Iterator[Node]:
        open_nodes = [self.find(start)]
        while open_nodes:
            node = open_nodes.pop()
            if wanted(node):
                yield node
            if isinstance(node, Folder):
                open_nodes.extend(reversed(node.children.values()))
#endregion
