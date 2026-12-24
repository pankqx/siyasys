import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { sellSeats } from '../src/lib/projects-models.ts';
import { ALL } from '../src/lib/syllabus.ts';

test('seats sold in one step never have two owners, and a gap gives them some', () => {
  for (const gap of [1, 40, 200]) assert.ok(sellSeats(1000, gap, true).every((n) => n <= 1));
  const extra = (gap: number) => sellSeats(400, gap, false).reduce((a, n) => a + Math.max(0, n - 1), 0);
  assert.ok(extra(200) > extra(40) && extra(40) > 0);
});
test('the projects link only to lessons that exist', () => {
  const ids = new Set(ALL.map((l) => l.id)), dir = new URL('../src/content/projects/', import.meta.url);
  for (const f of readdirSync(dir)) for (const [, id] of readFileSync(new URL(f, dir), 'utf8').matchAll(/\/learn\/([a-z0-9-]+\/[a-z0-9-]+)/g)) assert.ok(ids.has(id), `${f} -> ${id}`);
});
