"""The finished feeds: one sorted list of post IDs in Redis for each active reader."""
KEEP = 500         # how many IDs each feed holds
AWAY = 7 * 86400   # a feed nobody opens for a week disappears by itself
NEWEST = 2**53     # larger than any post ID

# Two marks sit at the very top of each feed, above all posts:
#   "open"  = deliveries may come in
#   "ready" = older posts have been filled in, so the feed can be read


def key(reader: int) -> str:
    return f"feed:{reader}"


#region deliver
# Only add to feeds that exist. People who have not been here for a week cost nothing.
DELIVER = """
local done = 0
for _, feed in ipairs(KEYS) do
  if redis.call('EXISTS', feed) == 1 then
    redis.call('ZADD', feed, ARGV[1], ARGV[1])
    redis.call('ZREMRANGEBYRANK', feed, 0, -tonumber(ARGV[2]) - 3)
    done = done + 1
  end
end
return done
"""


async def deliver(cache, post_id: int, readers: list[int]) -> int:
    return await cache.eval(DELIVER, len(readers), *map(key, readers), post_id, KEEP)
#endregion


#region stored
async def stored(cache, reader: int, before: int, limit: int) -> list[int] | None:
    """The next IDs of a finished feed, or None if there is no finished feed."""
    pipe = cache.pipeline()
    pipe.zscore(key(reader), "ready")
    pipe.zrevrangebyscore(key(reader), f"({min(before, NEWEST)}", 0, start=0, num=limit)
    pipe.expire(key(reader), AWAY)
    ready, ids, _ = await pipe.execute()
    return [int(i) for i in ids] if ready else None


async def rebuild(cache, reader: int, collect):
    """The order matters: open the feed first, and only then look for older posts.
    A post that arrives in between is found by one of the two, and never by neither."""
    await cache.zadd(key(reader), {"open": "inf"})
    ids = await collect()
    await cache.zadd(key(reader), {**{str(i): i for i in ids}, "ready": "inf"})
    await cache.expire(key(reader), AWAY)
#endregion
