import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cameras, picture, type Shot } from '../src/lib/shots.ts';
import { STORIES } from '../src/lib/stories.ts';
import { PRODUCTS } from '../src/lib/grow.ts';
import { CASES } from '../src/lib/cases.ts';
import { SHEETS } from '../src/lib/sheets.ts';
import { ALL, PARTS } from '../src/lib/syllabus.ts';

const ids = new Set(ALL.map((l) => l.id)), parts = new Set(PARTS.map((p) => p.slug));
const shows: [string, string, string][] = [
  ...[...STORIES, ...PRODUCTS].flatMap((s) => (s.shots as Shot[]).map((x, i): [string, string, string] => [`${s.slug} ${i + 1}`, s.map, x.show])),
  ...CASES.flatMap((c): [string, string, string][] => [[`${c.slug} sick`, c.map, c.sick.show], [`${c.slug} well`, c.map, c.well.show]]),
];
test('every step can be drawn', () => {
  const bad = shows.flatMap(([n, map, show]) => { try { picture(map, show); return []; } catch (e) { return [`${n}: ${(e as Error).message}`]; } });
  assert.deepEqual(bad, []);
});
test('all views of a story have one shape and contain their picture', () => {
  for (const s of STORIES) {
    const pics = s.shots.map((x) => picture(s.map, x.show)), views = cameras(pics);
    views.forEach(([x, y, w, h], i) => {
      const [a, b, c, d] = pics[i].view; assert.ok(Math.abs(w / h - views[0][2] / views[0][3]) < 1e-6);
      assert.ok(x <= a + 0.01 && y <= b + 0.01 && x + w >= a + c - 0.01 && y + h >= b + d - 0.01, `${s.slug} ${i + 1}`);
    });
  }
});
test('scenes, products, cases and cheatsheets point to real lessons and parts', () => {
  const lessons = [...STORIES, ...PRODUCTS, ...CASES].flatMap((x) => x.lessons).concat(SHEETS.flatMap((s) => s.signs.map((r) => r[3])));
  assert.deepEqual(lessons.filter((id) => !ids.has(id)), []);
  assert.deepEqual([...STORIES, ...PRODUCTS, ...CASES].map((x) => x.look).concat(SHEETS.map((s) => s.part)).filter((p) => !parts.has(p)), []);
  for (const list of [STORIES, PRODUCTS, CASES]) assert.equal(new Set(list.map((x) => x.slug)).size, list.length);
  assert.equal(new Set(SHEETS.map((s) => s.part)).size, SHEETS.length);
});
test('each case can be solved, and explains every building it asks about', () => {
  for (const c of CASES) { const standing = picture(c.map, c.sick.show).names; assert.ok(c.cause in c.parts, c.slug); for (const id of Object.keys(c.parts)) assert.ok(id in standing, `${c.slug}: ${id}`); assert.ok(c.repairs.length >= 3); }
});
test('the pictures understand every sign', () => {
  const p = picture('a server 0,0 "A"\nb db 4,0 "B"', 'a=100 b"New" a~~b a>b"ask"');
  assert.equal(p.buildings.find((x) => x.node.id === 'a')!.node.state, 'hot'); assert.equal(p.names.b, 'New'); assert.equal(p.meters[0].busy, 100); assert.equal(p.orbs.length, 2); assert.ok(p.orbs[0].heavy);
  assert.throws(() => picture('a server 0,0 "A"', 'a b'), /not on the map/); assert.throws(() => picture('a server 0,0 "A"\nb db 4,0 "B"', 'a a~b'), /not standing/);
});
