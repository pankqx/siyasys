"""Numbers become short codes that never collide and do not look like counting."""
ABC = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
ALL_CODES = 62**7
STEP = 2_654_435_761  # shares no factor with 62, so every number gets its own partner


#region base62
def base62(number: int) -> str:
    code = ""
    for _ in range(7):
        number, digit = divmod(number, 62)
        code = ABC[digit] + code
    return code


def code_for(number: int) -> str:
    return base62(number * STEP % ALL_CODES)
#endregion


#region block
class Numbers:
    """Hands out numbers from memory, and visits the database once per thousand."""

    def __init__(self, db):
        self.db, self.next, self.end = db, 0, 0

    async def take(self) -> int:
        while self.next >= self.end:
            start = await self.db.fetchval("SELECT nextval('link_numbers')")
            if self.next >= self.end:  # nobody else refilled while we waited
                self.next, self.end = start, start + 1000
        self.next += 1
        return self.next - 1
#endregion
