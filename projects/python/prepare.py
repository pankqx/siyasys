"""Empty the tables of one project: python prepare.py url_shortener"""
import asyncio
import sys

from lab import HERE, fresh

projects = sorted(f.parent.name for f in HERE.glob("*/schema.sql"))
if len(sys.argv) != 2 or sys.argv[1] not in projects:
    raise SystemExit(f"Usage: python prepare.py <{' | '.join(projects)}>")
asyncio.run(fresh(sys.argv[1]))
print(f"{sys.argv[1]} is ready, with empty tables.")
