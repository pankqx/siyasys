import test from 'node:test';
import assert from 'node:assert/strict';
import { ALPHABETS, BOOK, CAFES, CART, MEANINGS, RETRIES, SHARD_KEYS, assign, backlog, blast, bloomBits, breakerCall, bundle, burn, bytes, cardMemory, crack, estimate, fanout, forecast, fraudLine, lookup, lookupUser, nines, overload, owner, phaseAt, placeOrder, play, probeSearch, project, quadtree, quorum, raftFlip, raftStart, raftTick, raftWrite, release, rent, ring, scanCost, snowflake, span, stageAt, storm, suggest, touches, type Breaker, type Slot, findRoute, noShows, ROUTERS, stay } from '../src/lib/models.ts';
import { PARTS, ALL } from '../src/lib/syllabus.ts';
import { MOCKS, MUST, PATTERNS, PLANS } from '../src/lib/interview.ts';
import { EXAM, LEVELS, dueLessons, lessonsOf, reviewed } from '../src/lib/path.ts';
import { TERMS } from '../src/lib/glossary.ts';
import { describe as say, parseClasses } from '../src/lib/classes.ts';
import { raceStep, freshRace, freshVend, vend, runLifts, LIFT_RULES, FLOORS, CLASS_PHASES, classPhaseAt } from '../src/lib/models.ts';
import { parse, draw, route } from '../src/lib/scene.ts';

const base = { rps: 500, servers: 1, dead: 0, cache: false, replicas: 0, dbDead: false };

test('a lightly loaded system serves everyone', () => { const r = overload(base); assert.equal(r.errors, 0); assert.ok(r.latency < 100); });
test('one server drops traffic beyond its capacity', () => { const r = overload({ ...base, rps: 4000 }); assert.equal(r.worst, 'app'); assert.ok(Math.abs(r.errors - 0.75) < 0.01); });
test('adding servers moves the bottleneck to the database, and a cache relieves it', () => {
  const r = overload({ ...base, rps: 4000, servers: 6 }); assert.equal(r.worst, 'db'); assert.ok(r.errors > 0.5);
  assert.equal(overload({ ...base, rps: 4000, servers: 6, cache: true }).errors, 0);
});
test('killing every server serves nobody', () => { const r = overload({ ...base, dead: 1 }); assert.equal(r.served, 0); assert.equal(r.errors, 1); assert.ok(Number.isFinite(r.latency)); });
test('with the primary dead, reads survive on replicas and writes fail', () => { const r = overload({ ...base, replicas: 2, dbDead: true }); assert.ok(Math.abs(r.errors - 0.1) < 1e-9); });
test('availability multiplies along a chain and improves with copies', () => {
  assert.ok(Math.abs(nines(0.99, 1, 3) - 0.970299) < 1e-9); assert.ok(Math.abs(nines(0.99, 2, 1) - 0.9999) < 1e-9);
  assert.equal(span(525960 * 0.001), '8.8 hours');
});
test('estimates', () => { const e = estimate({ users: 86400, actions: 1, readsPerWrite: 10, kb: 1, peak: 3, years: 1 }); assert.equal(e.writes, 1); assert.equal(e.reads, 10); assert.equal(e.peakReads, 30); assert.equal(bytes(e.perDay), '86.4 MB'); });
test('eviction policies forget different things', () => {
  const run = (p: 'LRU' | 'LFU' | 'FIFO') => { let s: Slot[] = [], out: string | null = null; ['A', 'A', 'A', 'B', 'C', 'B', 'D'].forEach((k, i) => { const r = lookup(s, k, 3, p, i); s = r.slots; out = r.out; }); return out; };
  assert.equal(run('LRU'), 'A'); assert.equal(run('FIFO'), 'A'); assert.equal(run('LFU'), 'C');
});
test('consistent hashing moves about 1/n of keys', () => {
  const keys = Array.from({ length: 4000 }, (_, i) => `user${i}`), a = ring(['A', 'B', 'C', 'D'], 100), b = ring(['A', 'B', 'C', 'D', 'E'], 100);
  const moved = keys.filter((k) => owner(a, k) !== owner(b, k)); assert.ok(moved.length / 4000 > 0.12 && moved.length / 4000 < 0.29, `${moved.length}`);
  assert.ok(moved.every((k) => owner(b, k) === 'E'));
});
test('syllabus ids are unique and glossary links point at real lessons', () => {
  const ids = new Set(ALL.map((l) => l.id)); assert.equal(ids.size, ALL.length);
  for (const [t, , l] of TERMS) if (l) assert.ok(ids.has(l), `${t} -> ${l}`);
  for (const p of PARTS) draw(parse(p.landmark));
});
test('an index reads a handful of pages where a scan reads them all', () => {
  assert.deepEqual(scanCost(1_000_000), { scan: 10_000, index: 4 }); assert.equal(scanCost(100).index, 2);
});
test('isolation levels stop the problems they promise to stop', () => {
  const bad = (s: 'Lost update' | 'Changing read' | 'Write skew', l: 'Read committed' | 'Repeatable read' | 'Serializable') => play(s, l).broken;
  assert.deepEqual([bad('Lost update', 'Read committed'), bad('Lost update', 'Repeatable read'), bad('Lost update', 'Serializable')], [true, false, false]);
  assert.deepEqual([bad('Changing read', 'Read committed'), bad('Changing read', 'Repeatable read'), bad('Changing read', 'Serializable')], [true, false, false]);
  assert.deepEqual([bad('Write skew', 'Read committed'), bad('Write skew', 'Repeatable read'), bad('Write skew', 'Serializable')], [true, true, false]);
});
test('a read sees the newest write exactly when the groups must overlap', () => {
  const up = [true, true, true, true, true];
  for (let w = 1; w <= 5; w++) for (let r = 1; r <= 5; r++) assert.equal(quorum(up, w, r).fresh, w + r > 5);
  assert.equal(quorum([true, true, false, false, false], 3, 1).wrote, null);
  assert.equal(quorum([true, true, false, false, false], 1, 3).read, null);
  assert.equal(quorum([true, true, true, false, false], 3, 3).fresh, true);
});
test('every shard key shares out the whole load', () => {
  for (const k of Object.values(SHARD_KEYS)) assert.equal(k.load.reduce((a, b) => a + b), 100);
});
test('a backlog grows in the spike, drains afterwards, and respects its limit', () => {
  const calm = backlog({ rate: 50, spike: 1, workers: 6, policy: 'No limit' }); assert.equal(calm.peak, 0);
  const b = backlog({ rate: 50, spike: 3, workers: 6, policy: 'No limit' });
  assert.equal(b.peak, 90 * 60 * 10); assert.equal(b.clear, 110);
  const never = backlog({ rate: 70, spike: 1, workers: 6, policy: 'No limit' }); assert.equal(never.clear, null);
  const d = backlog({ rate: 50, spike: 3, workers: 6, policy: 'Drop the extra' }); assert.equal(d.peak, d.limit); assert.equal(d.dropped, 54_000 - d.limit);
  const s = backlog({ rate: 50, spike: 3, workers: 6, policy: 'Slow the sender' }); assert.equal(s.peak, s.limit); assert.equal(s.dropped, 0); assert.equal(s.clear, b.clear);
});
test('each partition has one reader, and spare readers get nothing', () => {
  assert.deepEqual(assign(3, 2), [[0, 2], [1]]); assert.deepEqual(assign(3, 4), [[0], [1], [2], []]);
});
test('an election needs a majority, and a confirmed entry survives every crash that leaves one', () => {
  let s = raftStart(); assert.equal(s.leader, 0);
  s = raftFlip(raftFlip(raftFlip(s, 0), 1), 2); assert.equal(raftTick(s).leader, null);
  let seed = 7; const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  s = raftStart(); const kept: number[] = [];
  for (let i = 0; i < 5000; i++) {
    const k = rnd(4); s = k === 0 ? raftFlip(s, rnd(5)) : k === 1 ? raftWrite(s) : raftTick(s);
    if (s.leader === null) continue;
    const log = s.nodes[s.leader].log;
    kept.forEach((t, x) => assert.equal(log[x], t));
    for (let x = kept.length; x < s.committed; x++) kept.push(log[x]);
  }
  assert.ok(kept.length > 50);
});
test('a Bloom filter never forgets a word it was given', () => {
  const words = ['apple', 'pear', 'plum'], on = new Set(words.flatMap(bloomBits));
  for (const w of words) assert.ok(bloomBits(w).every((b) => on.has(b) && b >= 0 && b < 32));
});
test('jitter beats every synchronised way of retrying when the server is weak', () => {
  const by = Object.fromEntries(RETRIES.map((p) => [p, storm(p, 200)]));
  assert.ok(by['Backoff and jitter'].done! < 60);
  for (const p of RETRIES.slice(0, 3)) { assert.equal(Math.round(by[p].peak), 3000); assert.ok(by[p].calls > by['Backoff and jitter'].calls); assert.ok(by[p].done === null || by[p].done! > by['Backoff and jitter'].done!); }
});
test('a circuit breaker opens after three failures and closes after one good trial', () => {
  let b: Breaker = { state: 'closed', fails: 0, rest: 0 }; const seen: string[] = [];
  for (const ok of [true, false, false, false, true, true, true, true]) { const r = breakerCall(b, ok); b = r.b; seen.push(r.result); }
  assert.deepEqual(seen, ['ok', 'timeout', 'timeout', 'timeout', 'refused', 'refused', 'refused', 'ok']); assert.equal(b.state, 'closed');
  assert.equal(breakerCall({ state: 'half-open', fails: 0, rest: 0 }, false).b.state, 'open');
});
test('shuffle sharding leaves only the guilty customer fully down', () => {
  assert.deepEqual([blast('All together', 3).down, blast('Four groups', 3).down, blast('Shuffled', 3).down, blast('Shuffled', 3).half], [28, 7, 1, 12]);
});
test('replaying events gives the state at any moment', () => {
  assert.deepEqual(project(CART, 0).items, {});
  const end = project(CART, CART.length); assert.deepEqual(end.items, { Tea: 2, Honey: 1 }); assert.equal(end.total, 21); assert.deepEqual(end.removed, { Mug: 1 });
  assert.equal(project(CART, 3).items['Mug'], 1);
});
test('functions win when quiet and servers win when busy', () => {
  const quiet = rent({ perMonth: 1e5, ms: 100, gb: 0.5 }), busy = rent({ perMonth: 1e9, ms: 100, gb: 0.5 });
  assert.ok(quiet.functions < quiet.servers); assert.ok(busy.functions > busy.servers);
});
test('a canary hurts far fewer people than a big bang', () => {
  const at = (k: Parameters<typeof release>[0]) => release(k, 5).hurt;
  assert.ok(at('Canary') < at('Rolling') / 10); assert.ok(at('Rolling') < at('Blue-green')); assert.ok(at('Blue-green') < at('All at once'));
});
test('burn rates choose the right alarm', () => {
  assert.equal(Math.round(burn(0.999, 0.001).rate), 1); assert.equal(Math.round(burn(0.999, 0.001).days), 30);
  assert.equal(burn(0.999, 0.02).alarm, 'page'); assert.equal(burn(0.99, 0.02).alarm, 'ticket'); assert.equal(burn(0.99, 0.001).alarm, 'none');
});
test('slow hashes and long passwords resist guessing', () => {
  const day = 86400;
  assert.ok(crack('Fast hash', ALPHABETS['a to z'], 8).seconds < 60); assert.ok(crack('Slow hash', ALPHABETS['a to z'], 8).seconds > 30 * day);
  assert.equal(crack('Plain text', 26, 16).seconds, 0); assert.ok(crack('Fast hash', 95, 16).seconds > 1e6 * 365 * day);
});
test('glued SQL leaks or breaks, and parameters do neither', () => {
  assert.deepEqual(lookupUser('maria', false).rows, ['Maria']); assert.equal(lookupUser("O'Brien", false).error, true);
  assert.equal(lookupUser("' OR '1'='1", false).leak, true); assert.equal(lookupUser("' OR '1'='1", true).rows.length, 0); assert.deepEqual(lookupUser("O'Brien", true).rows, ["O'Brien"]);
});
test('snowflake IDs keep the order of time', () => {
  const a = BigInt(snowflake(1.8e12, 1023, 4095).id), b = BigInt(snowflake(1.8e12 + 1, 0, 0).id);
  assert.ok(b > a); assert.equal(snowflake(1.8e12, 5, 3).bits.length, 64); assert.equal(parseInt(snowflake(1.8e12, 5, 3).bits.slice(42, 52), 2), 5); assert.equal(parseInt(snowflake(1.8e12, 5, 3).bits.slice(52), 2), 3);
});
test('typeahead returns the most popular words for a prefix', () => {
  const s = suggest('CA'); assert.ok(s.top.length > 1 && s.top.every(([w]) => w.startsWith('ca'))); assert.ok(s.top[0][1] >= s.top[1][1]); assert.equal(suggest('zzz').top.length, 0);
});
test('a quadtree holds every point once and finds everything near', () => {
  const cells = quadtree(CAFES, 6), me = { x: 0.44, y: 0.42 }, hit = cells.filter((c) => touches(c, me, 0.11));
  assert.equal(cells.reduce((a, c) => a + c.n, 0), CAFES.length); assert.ok(cells.every((c) => c.n <= 6 || c.s <= 1 / 64));
  for (const p of CAFES) if (Math.hypot(p.x - me.x, p.y - me.y) <= 0.11) assert.ok(hit.some((c) => p.x >= c.x && p.x < c.x + c.s && p.y >= c.y && p.y < c.y + c.s));
});
test('a mixed feed spares stars and ordinary readers', () => {
  assert.equal(fanout('Deliver at once', 5e7).writes, 5e7); assert.equal(fanout('Mixed', 5e7).writes, 1); assert.equal(fanout('Mixed', 300).writes, 300);
  assert.equal(fanout('Collect when reading', 300).lists, 300); assert.equal(fanout('Mixed', 300).lists, 6);
});
test('the matching engine takes the best price first and leaves the rest waiting', () => {
  const r = placeOrder(BOOK, { side: 'Buy', price: 101, qty: 200 });
  assert.ok(r.trades.every((t, i, a) => !i || t.price >= a[i - 1].price)); assert.ok(r.trades.every((t) => t.price <= 101));
  const traded = r.trades.reduce((a, t) => a + t.qty, 0), before = BOOK.reduce((a, o) => a + o.qty, 0), after = r.book.reduce((a, o) => a + o.qty, 0);
  assert.equal(after, before - traded + (200 - traded)); assert.equal(placeOrder(BOOK, { side: 'Buy', price: 95, qty: 10 }).trades.length, 0);
  const bid = Math.max(...r.book.filter((o) => o.side === 'Buy').map((o) => o.price)), ask = Math.min(...r.book.filter((o) => o.side === 'Sell').map((o) => o.price)); assert.ok(bid < ask);
});
test('larger bundles manage more and wait longer', () => {
  assert.ok(bundle(32, 100).capacity > 8 * bundle(1, 100).capacity); assert.equal(bundle(1, 500).slowest, Infinity); assert.ok(bundle(32, 100).slowest > bundle(4, 100).slowest);
});
test('notebooks fill the card, not the weights', () => {
  const m = cardMemory(110, 4000, 16); assert.ok(m.notes > m.room && m.fits > 100); assert.equal(cardMemory(1, 60000, 16).fits, 7); assert.equal(cardMemory(1, 60000, 4).fits, 8);
});
test('opening all districts finds every neighbour', () => {
  for (const q of [{ x: 0.5, y: 0.5 }, { x: 0.1, y: 0.9 }]) { const all = probeSearch(q, 12), one = probeSearch(q, 1); assert.equal(all.found, 10); assert.equal(all.compared, MEANINGS.length); assert.ok(one.found <= 10 && one.compared < all.compared); }
});
test('a stricter line catches more fraud and stops more honest people', () => { const a = fraudLine(0.3), b = fraudLine(0.8); assert.ok(a.caught > b.caught && a.stopped > b.stopped && a.precision < b.precision); });
test('interview phases and growth stages', () => {
  assert.deepEqual([0, 6, 19.9, 20, 45].map(phaseAt), [0, 1, 2, 3, 4]); assert.deepEqual([10, 1e4, 5e5, 1e7, 1e8, 1e9].map(stageAt), [0, 1, 2, 3, 4, 5]);
});
test('six percent a month doubles in a year', () => { const f = forecast(1000, 6, 2000); assert.ok(f.load[12] > 2000 && f.full > 11 && f.full < 12); assert.equal(forecast(1000, 0, 2000).full, Infinity); });
test('aiming finds the same route with less work, and main roads come close', () => {
  for (const jam of [false, true]) for (const x of [9, 16, 28]) {
    const [a, b, c] = ROUTERS.map((h) => findRoute(h, [x, 6], jam));
    assert.equal(a.seconds, b.seconds); assert.ok(c.seconds >= a.seconds && c.seconds < a.seconds * 1.1); assert.ok(b.seen.length <= a.seen.length && c.seen.length < a.seen.length);
  }
  assert.ok(findRoute('Look everywhere', [28, 6], true).seconds > findRoute('Look everywhere', [28, 6], false).seconds);
});
test('the fullest night decides, and overbooking trades empty rooms for risk', () => {
  assert.equal(stay(3, 3, 0).free, 1); assert.equal(stay(10, 3, 0).free, 0); assert.equal(stay(10, 3, 5).free, 5);
  const a = noShows(100), b = noShows(105), c = noShows(112); assert.ok(Math.abs(a.empty - 8) < 1e-6 && a.turned === 0); assert.ok(b.empty < a.empty && b.turned < 0.1 && c.turned > b.turned);
});
test('interview data points only to real lessons, and the year covers the whole course', () => {
  const ids = new Set(ALL.map((l) => l.id)), used = [...MUST, ...MOCKS].map((x) => x.id).concat(PLANS.flatMap((p) => p.steps.flatMap((s) => s.ids)), PATTERNS.flatMap((p) => p.ids));
  assert.deepEqual(used.filter((id) => !ids.has(id)), []); assert.equal(new Set(MUST.map((m) => m.id)).size, MUST.length);
  assert.equal(new Set(PLANS[0].steps.flatMap((s) => s.ids)).size, ALL.length); assert.equal(new Set(PLANS[1].steps.flatMap((s) => s.ids)).size, MUST.length);
});
test('the path contains every part exactly once', () => { assert.deepEqual(LEVELS.flatMap((l) => l.parts).sort(), PARTS.map((p) => p.slug).sort()); for (const l of LEVELS) assert.ok(lessonsOf(l).length * 3 >= EXAM.questions); });
test('finished lessons come back later and later, and sooner after a mistake', () => {
  const day = 864e5, done = { a: 0, b: 1 * day };
  assert.deepEqual(dueLessons(done, {}, 1.5 * day).due, []); assert.deepEqual(dueLessons(done, {}, 2 * day).due, ['a']); assert.equal(dueLessons(done, {}, 0).next, 2 * day);
  const once = reviewed(undefined, true, 2 * day); assert.equal(once.at, 9 * day); const twice = reviewed(once, true, once.at); assert.equal(twice.at - once.at, 21 * day);
  assert.deepEqual(reviewed(twice, false, 0), { step: 0, at: day }); assert.equal(reviewed({ step: 4, at: 0 }, true, 0).at, 180 * day); assert.deepEqual(dueLessons({}, {}, 0), { due: [], next: null });
});
test('scene roads are the same in both directions', () => { const a = { x: 0, y: 3 }, b = { x: 3, y: 0 }; assert.deepEqual(route(a, b), route(b, a).reverse()); });
test('roads avoid other buildings', () => { const r = route({ x: 0, y: 0 }, { x: 3, y: 3 }, [{ x: 3, y: 0 }]); assert.deepEqual(r[1], [0, 3]); assert.throws(() => route({ x: 0, y: 0 }, { x: 6, y: 0 }, [{ x: 3, y: 0 }]), /run through/); });
test('scene mistakes are reported', () => { assert.throws(() => parse('a: castle 0,0'), /unknown kind/); assert.throws(() => parse('a: db 0,0\na > b'), /no node/); });

test('class diagrams place their boxes without overlap and name every connection', () => {
  const g = parseClasses('Car 0,0 "drive()"\nEngine 0,1 "range_km()" interface\nDriver 1,0 "name"\nCar has Engine "1 or more"\nCar uses Driver');
  for (const a of g.boxes) for (const b of g.boxes) assert.ok(a === b || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
  assert.match(say(g), /Car has Engine \(1 or more\)/); assert.throws(() => parseClasses('Car flies Moon'));
});
test('a lock saves the egg in every order of steps, and without one it can get lost', () => {
  const ends = (locked: boolean) => { const out = new Set<number>(); const go = (r: ReturnType<typeof freshRace>) => { const n = locked ? 5 : 3; if (r.threads.every((x) => x.step === n)) return void out.add(r.value); for (const w of [0, 1] as const) { const x = raceStep(r, w, locked); if (x.threads[w].step !== r.threads[w].step) go(x); } }; go(freshRace()); return [...out].sort(); };
  assert.deepEqual(ends(false), [7, 8]); assert.deepEqual(ends(true), [8]);
});
test('the drinks machine keeps the money right', () => {
  let v = vend(freshVend(), 'water'); assert.equal(v.state, 'Waiting'); v = vend(v, 'coin 100'); v = vend(v, 'water'); assert.equal(v.credit, 100); assert.equal(v.count, 3);
  v = vend(vend(v, 'coin 50'), 'water'); assert.deepEqual([v.state, v.credit, v.count], ['Waiting', 0, 2]); assert.match(v.says, /20 change/);
  v = vend(vend(v, 'coin 50'), 'technician'); assert.equal(vend(v, 'coin 50').credit, 0); assert.equal(vend(v, 'technician').state, 'Waiting');
});
test('lifts stay in the house and meet the same people under both rules', () => {
  const runs = LIFT_RULES.map((r) => runLifts(r, 45)); for (const f of runs.flat()) assert.ok(f.at.every((x) => x >= 0 && x < FLOORS));
  const met = runs.map((r) => r[r.length - 1].served + r[r.length - 1].waiting.reduce((a, b) => a + b, 0)); assert.equal(met[0], met[1]);
  assert.equal(classPhaseAt(50), CLASS_PHASES.length - 1);
});
