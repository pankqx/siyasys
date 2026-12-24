"""Three in a row, on a board of any size, with a check that never searches the board."""
from __future__ import annotations

from enum import Enum


#region game
class Mark(Enum):
    X = 1
    O = -1

    @property
    def other(self) -> Mark:
        return Mark.O if self is Mark.X else Mark.X


class Lines:
    """Counts each row, column and diagonal: X adds one, O takes one away. At n or -n, somebody has won."""

    def __init__(self, n: int):
        self.n, self.rows, self.columns, self.down, self.up = n, [0] * n, [0] * n, 0, 0

    def add(self, row: int, column: int, mark: Mark, sign: int = 1) -> bool:
        step = mark.value * sign
        self.rows[row] += step
        self.columns[column] += step
        if row == column:
            self.down += step
        if row + column == self.n - 1:
            self.up += step
        return any(abs(c) == self.n for c in (self.rows[row], self.columns[column], self.down, self.up))


class Game:
    def __init__(self, n: int = 3):
        self.n, self.cells, self.lines = n, {}, Lines(n)
        self.turn, self.winner, self.moves = Mark.X, None, []

    @property
    def over(self) -> bool:
        return self.winner is not None or len(self.cells) == self.n ** 2

    def play(self, row: int, column: int) -> None:
        if self.over:
            raise ValueError("the game is over")
        if not (0 <= row < self.n and 0 <= column < self.n):
            raise ValueError("outside the board")
        if (row, column) in self.cells:
            raise ValueError("this field is taken")
        self.cells[row, column] = self.turn
        self.moves.append((row, column))
        if self.lines.add(row, column, self.turn):
            self.winner = self.turn
        self.turn = self.turn.other

    def undo(self) -> None:
        if not self.moves:
            raise ValueError("nothing to take back")
        row, column = self.moves.pop()
        mark = self.cells.pop((row, column))
        self.lines.add(row, column, mark, sign=-1)
        self.turn, self.winner = mark, None
#endregion
