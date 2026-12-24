/** The arithmetic behind the simulators, kept apart from the drawing so it can be tested. */

export type Load = { rps: number; servers: number; dead: number; cache: boolean; replicas: number; dbDead: boolean };
export const CAP = { server: 1000, db: 1500, hit: 0.9, reads: 0.9 };

export function overload(s: Load) {
  const alive = Math.max(0, s.servers - s.dead);
  const app = alive ? s.rps / (alive * CAP.server) : Infinity;
  const through = alive ? Math.min(s.rps, alive * CAP.server) : 0;
  const writes = through * (1 - CAP.reads);
  const misses = through * CAP.reads * (s.cache ? 1 - CAP.hit : 1);
  // With replicas, reads move off the primary. Writes always go to the primary and are copied to every replica.
  const primary = s.dbDead ? Infinity : (writes + (s.replicas ? 0 : misses)) / CAP.db;
  const replica = s.replicas ? (writes * 0.5 + misses / s.replicas) / CAP.db : 0;
  const wOk = s.dbDead ? 0 : Math.min(1, 1 / Math.max(primary, 1e-9));
  const rOk = s.replicas ? Math.min(1, 1 / Math.max(replica, 1e-9)) : wOk;
  const hitShare = s.cache ? CAP.hit : 0;
  const served = through * ((1 - CAP.reads) * wOk + CAP.reads * (hitShare + (1 - hitShare) * rOk));
  const wait = (base: number, u: number) => base / (1 - Math.min(u, 0.97));
  const latency = 20 + wait(12, app) + (s.cache ? 1 : 0) + (1 - hitShare * CAP.reads) * wait(18, Math.max(primary, replica));
  const worst = ([['app', app], ['db', primary], ['replica', replica]] as const).reduce((a, b) => (b[1] > a[1] ? b : a));
  return { app, primary, replica, served, errors: s.rps ? 1 - served / s.rps : 0, latency, worst: worst[0], peak: worst[1] };
}

export const nines = (one: number, copies: number, chain: number) => Math.pow(1 - Math.pow(1 - one, copies), chain);
export const MIN_YEAR = 365.25 * 24 * 60;
export function span(minutes: number): string {
  if (minutes >= 2880) return `${(minutes / 1440).toFixed(1)} days`;
  if (minutes >= 90) return `${(minutes / 60).toFixed(1)} hours`;
  if (minutes >= 1) return `${minutes.toFixed(1)} minutes`;
  if (minutes * 60 >= 0.1) return `${(minutes * 60).toFixed(1)} seconds`;
  return 'under 0.1 seconds';
}

export function estimate(i: { users: number; actions: number; readsPerWrite: number; kb: number; peak: number; years: number }) {
  const writes = (i.users * i.actions) / 86400, reads = writes * i.readsPerWrite;
  const perDay = i.users * i.actions * i.kb * 1000;
  return { writes, reads, peakReads: reads * i.peak, peakWrites: writes * i.peak, perDay, total: perDay * 365 * i.years * 3, egress: reads * i.peak * i.kb * 1000 };
}
export function bytes(n: number) {
  const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB'];
  let i = 0; while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
  return `${n >= 100 || i === 0 ? Math.round(n) : n.toFixed(1)} ${u[i]}`;
}
export function big(n: number) {
  for (const [v, s] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const) if (n >= v) return `${+(n / v).toFixed(n / v >= 100 ? 0 : 1)}${s}`;
  return n >= 10 ? `${Math.round(n)}` : `${+n.toFixed(1)}`;
}

export type Policy = 'LRU' | 'LFU' | 'FIFO';
export type Slot = { key: string; at: number; used: number; hits: number };
/** One cache lookup. Returns the new slots, what happened and what was forgotten. */
export function lookup(slots: Slot[], key: string, size: number, policy: Policy, now: number) {
  const f = slots.find((s) => s.key === key);
  if (f) return { slots: slots.map((s) => (s === f ? { ...s, used: now, hits: s.hits + 1 } : s)), hit: true, out: null as string | null };
  let next = slots, out: string | null = null;
  if (slots.length >= size) {
    const rank = (s: Slot) => (policy === 'LRU' ? [s.used, 0] : policy === 'LFU' ? [s.hits, s.used] : [s.at, 0]);
    const victim = slots.reduce((a, b) => { const [x, y] = [rank(a), rank(b)]; return y[0] < x[0] || (y[0] === x[0] && y[1] < x[1]) ? b : a; });
    out = victim.key; next = slots.filter((s) => s !== victim);
  }
  return { slots: [...next, { key, at: now, used: now, hits: 1 }], hit: false, out };
}

export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function ring(nodes: string[], vnodes: number) {
  return nodes.flatMap((n) => Array.from({ length: vnodes }, (_, i) => ({ n, at: hash(`${n}#${i}`) }))).sort((a, b) => a.at - b.at);
}
export const owner = (r: { n: string; at: number }[], key: string) => { const h = hash(key); return (r.find((x) => x.at >= h) ?? r[0]).n; };

/** Pages read to find one row, with 100 rows to a page and 300 keys to an index page. */
export function scanCost(rows: number) {
  return { scan: Math.ceil(rows / 100), index: Math.max(1, Math.ceil(Math.log(rows) / Math.log(300) - 1e-9)) + 1 };
}

export const LEVELS = ['Read committed', 'Repeatable read', 'Serializable'] as const;
export const STORIES = ['Lost update', 'Changing read', 'Write skew'] as const;
export type Step = { who: 'A' | 'B'; text: string; bad?: boolean };
/** Two transactions, interleaved, with the results PostgreSQL gives at each level. */
export function play(story: (typeof STORIES)[number], level: (typeof LEVELS)[number]): { steps: Step[]; end: string; broken: boolean } {
  const rc = level === 'Read committed', ser = level === 'Serializable';
  if (story === 'Lost update') return {
    steps: [{ who: 'A', text: 'Reads the balance: 100' }, { who: 'B', text: 'Reads the balance: 100' }, { who: 'A', text: 'Adds 50 and saves 150' }, { who: 'A', text: 'Commits' },
      rc ? { who: 'B', text: 'Adds 20 and saves 120', bad: true } : { who: 'B', text: 'Tries to save 120. Refused, because the row changed since it looked' },
      rc ? { who: 'B', text: 'Commits', bad: true } : { who: 'B', text: 'Starts again, reads 150, saves 170' }],
    end: rc ? 'The balance is 120. It should be 170, so A’s 50 has vanished.' : 'The balance is 170. B had to try once more, and nothing was lost.', broken: rc,
  };
  if (story === 'Changing read') return {
    steps: [{ who: 'A', text: 'Counts the stock: 10' }, { who: 'B', text: 'Sells 4 and commits' }, rc ? { who: 'A', text: 'Counts the stock again: 6', bad: true } : { who: 'A', text: 'Counts the stock again: 10' }],
    end: rc ? 'One report contains two different counts, so its totals do not add up.' : 'A works from one frozen picture, so its report agrees with itself. It is slightly old, and that is fine.', broken: rc,
  };
  return {
    steps: [{ who: 'A', text: 'Counts doctors on call: 2' }, { who: 'B', text: 'Counts doctors on call: 2' }, { who: 'A', text: 'Takes Dr Ada off call' }, { who: 'B', text: 'Takes Dr Bo off call', bad: !ser }, { who: 'A', text: 'Commits' },
      ser ? { who: 'B', text: 'Tries to commit. Refused, and must start again' } : { who: 'B', text: 'Commits', bad: true }],
    end: ser ? 'B tries again, now counts 1 doctor, and stops. Somebody is still on call.' : 'Nobody is on call. Each change was fine alone, and they touched different rows, so nothing noticed.', broken: !ser,
  };
}

/** Worst case for a leaderless store: the write lands on the first live copies, the read asks the last ones. */
export function quorum(up: boolean[], w: number, r: number) {
  const live = up.flatMap((u, i) => (u ? [i] : []));
  const wrote = live.length >= w ? live.slice(0, w) : null, read = live.length >= r ? live.slice(-r) : null;
  return { wrote, read, fresh: !!wrote && !!read && read.some((i) => wrote.includes(i)) };
}

/** Share of new orders landing on each of four shards, and how many shards two common questions must visit. */
export const SHARD_KEYS = {
  'Customer': { load: [25, 26, 24, 25], one: 1, day: 4, say: 'Orders spread evenly, and each customer’s orders sit together. Reports about a day must ask everyone.' },
  'Order date': { load: [0, 0, 0, 100], one: 4, day: 1, say: 'Every new order goes to the newest shard, while the other three sit idle. You bought four machines and use one.' },
  'Country': { load: [58, 24, 11, 7], one: 1, day: 4, say: 'Countries are not the same size. The first shard is overloaded, and a large country cannot be split any further.' },
  'Customer, one is huge': { load: [17, 49, 17, 17], one: 1, day: 4, say: 'The key was a good one until a giant arrived. Their orders all share one key, so they all share one shard.' },
} as const;
export type ShardKeyName = keyof typeof SHARD_KEYS;

export const POLICIES = ['No limit', 'Drop the extra', 'Slow the sender'] as const;
/** Two hours of a queue, minute by minute. The spike lasts from minute 10 to minute 20, and a worker does 10 jobs a second. */
export function backlog(p: { rate: number; spike: number; workers: number; policy: (typeof POLICIES)[number] }) {
  const limit = 20_000, cap = p.workers * 600, line: number[] = [0];
  let q = 0, held = 0, dropped = 0, peak = 0, mostHeld = 0, clear: number | null = 0;
  for (let t = 0; t < 120; t++) {
    const come = held + p.rate * 60 * (t >= 10 && t < 20 ? p.spike : 1);
    q = Math.max(0, q + come - cap); held = 0;
    if (p.policy !== 'No limit' && q > limit) { if (p.policy === 'Drop the extra') dropped += q - limit; else held = q - limit; q = limit; }
    peak = Math.max(peak, q); mostHeld = Math.max(mostHeld, held); line.push(q);
    if (q + held > 0) clear = null; else if (clear === null) clear = t + 1;
  }
  return { line, peak, limit, dropped, mostHeld, clear, wait: peak / (p.workers * 10) };
}
/** Hands partitions out to the readers of one group, one at a time. */
export const assign = (partitions: number, readers: number) => Array.from({ length: readers }, (_, r) => Array.from({ length: partitions }, (_, p) => p).filter((p) => p % readers === r));

/** A small Raft group of five. A log is the list of terms in which each entry was written. */
export type Raft = { term: number; leader: number | null; committed: number; next: number; nodes: { up: boolean; log: number[] }[] };
export const raftStart = (): Raft => ({ term: 1, leader: 0, committed: 1, next: 2, nodes: Array.from({ length: 5 }, () => ({ up: true, log: [1] })) });
const alive = (s: Raft) => s.nodes.filter((n) => n.up).length;
export function raftFlip(s: Raft, i: number): Raft {
  const nodes = s.nodes.map((n, k) => (k === i ? { ...n, up: !n.up } : n));
  return { ...s, nodes, leader: s.leader === i ? null : s.leader };
}
/** The leader copies its log to everyone alive. An entry counts once a majority has it and it, or a later one, is from this term. */
function share(s: Raft): Raft {
  if (s.leader === null) return s;
  const log = s.nodes[s.leader].log, safe = alive(s) >= 3 && log.at(-1) === s.term;
  return { ...s, nodes: s.nodes.map((n) => (n.up ? { ...n, log } : n)), committed: safe ? log.length : s.committed };
}
export function raftWrite(s: Raft): Raft {
  if (s.leader === null) return s;
  return share({ ...s, nodes: s.nodes.map((n, i) => (i === s.leader ? { ...n, log: [...n.log, s.term] } : n)) });
}
/** Time passes: a leader brings the others up to date, or the group elects the live member with the newest log. */
export function raftTick(s: Raft): Raft {
  if (s.leader !== null) return share(s);
  if (alive(s) < 3) return s;
  let best = -1;
  s.nodes.forEach((n, i) => { if (!n.up) return; const b = s.nodes[best]; if (!b || (n.log.at(-1) ?? 0) > (b.log.at(-1) ?? 0) || (n.log.at(-1) === b.log.at(-1) && n.log.length > b.log.length)) best = i; });
  return { ...s, leader: best, term: s.next, next: s.next + 1 };
}

/** The three places, out of 32, that a word lights up. */
export const bloomBits = (w: string) => ['a', 'b', 'c'].map((s) => Math.floor(hash(`${s}:${w}`) * 32));

export const RETRIES = ['At once', 'Every 5 seconds', 'Backoff', 'Backoff and jitter'] as const;
/** 3,000 clients lose their connection at the same moment. The server can take back `cap` a second. */
export function storm(policy: (typeof RETRIES)[number], cap: number) {
  const T = 120, due: number[][] = Array.from({ length: T + 70 }, () => Array(T + 2).fill(0)), load: number[] = [];
  let calls = 0, left = 3000, done: number | null = null;
  const plan = (t: number, k: number, n: number) => {
    const most = Math.min(32, 2 ** (k + 1));
    if (policy === 'Backoff and jitter') for (let d = 1; d <= most; d++) due[t + d][k + 1] += n / most;
    else due[t + (policy === 'At once' ? 1 : policy === 'Every 5 seconds' ? 5 : most)][k + 1] += n;
  };
  plan(0, 0, 3000); load.push(0);
  for (let t = 1; t < T; t++) {
    const all = due[t].reduce((a, b) => a + b, 0);
    // Past its limit a server wastes effort on calls it cannot finish, so it serves fewer, not more.
    const ok = all <= cap ? 1 : (cap / all) ** 2;
    load.push(all); calls += all; left -= all * ok;
    if (done === null && left < 1) done = t;
    if (ok < 1) due[t].forEach((n, k) => n && plan(t, k, n * (1 - ok)));
  }
  return { load, peak: Math.max(...load), calls, left: Math.max(0, left), done };
}

/** A circuit breaker that opens after three failures in a row and rests for three calls' worth of time. */
export type Breaker = { state: 'closed' | 'open' | 'half-open'; fails: number; rest: number };
export function breakerCall(b: Breaker, healthy: boolean): { b: Breaker; result: 'ok' | 'timeout' | 'refused' } {
  if (b.state === 'open') return b.rest > 1 ? { b: { ...b, rest: b.rest - 1 }, result: 'refused' } : { b: { state: 'half-open', fails: 0, rest: 0 }, result: 'refused' };
  if (healthy) return { b: { state: 'closed', fails: 0, rest: 0 }, result: 'ok' };
  const fails = b.fails + 1;
  return { b: b.state === 'half-open' || fails >= 3 ? { state: 'open', fails: 0, rest: 3 } : { ...b, fails }, result: 'timeout' };
}

export const LAYOUTS = ['All together', 'Four groups', 'Shuffled'] as const;
/** 28 customers on 8 workers. Each gets all of them, one fixed pair, or a pair that nobody else has. */
export function layout(kind: (typeof LAYOUTS)[number]): number[][] {
  if (kind === 'All together') return Array.from({ length: 28 }, () => [0, 1, 2, 3, 4, 5, 6, 7]);
  if (kind === 'Four groups') return Array.from({ length: 28 }, (_, c) => [(c % 4) * 2, (c % 4) * 2 + 1]);
  const pairs: number[][] = []; for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) pairs.push([a, b]);
  return pairs;
}
/** The guilty customer breaks every worker it uses. */
export function blast(kind: (typeof LAYOUTS)[number], bad: number) {
  const all = layout(kind), broken = all[bad], hit = all.map((w) => w.filter((x) => broken.includes(x)).length / w.length);
  return { broken, hit, down: hit.filter((h) => h === 1).length, half: hit.filter((h) => h > 0 && h < 1).length };
}

export type CartEvent = { type: 'Added' | 'Removed'; item: string; price: number; at: string } | { type: 'Paid'; at: string };
export const CART: CartEvent[] = [
  { type: 'Added', item: 'Tea', price: 6, at: '10:02' }, { type: 'Added', item: 'Mug', price: 14, at: '10:03' }, { type: 'Added', item: 'Tea', price: 6, at: '10:05' },
  { type: 'Removed', item: 'Mug', price: 14, at: '10:09' }, { type: 'Added', item: 'Honey', price: 9, at: '10:11' }, { type: 'Paid', at: '10:12' },
];
/** Folds the first `n` events into different views of the same history. */
export function project(events: CartEvent[], n: number) {
  const count: Record<string, number> = {}, removed: Record<string, number> = {}; let total = 0, paid = false;
  for (const e of events.slice(0, n)) {
    if (e.type === 'Paid') { paid = true; continue; }
    const by = e.type === 'Added' ? 1 : -1;
    count[e.item] = (count[e.item] ?? 0) + by; total += by * e.price;
    if (by < 0) removed[e.item] = (removed[e.item] ?? 0) + 1;
  }
  return { items: Object.fromEntries(Object.entries(count).filter(([, c]) => c > 0)), removed, total, paid };
}

/** Rough monthly cost in dollars: functions at typical list prices, against always-on machines at 35 dollars that handle 20 requests at a time. Peak is four times the average. */
export function rent(p: { perMonth: number; ms: number; gb: number }) {
  const functions = (p.perMonth / 1e6) * 0.2 + p.perMonth * (p.ms / 1000) * p.gb * 0.0000166667;
  const atOnce = ((p.perMonth * 4) / (30 * 86400)) * (p.ms / 1000), machines = Math.max(2, Math.ceil(atOnce / 20));
  return { functions, servers: machines * 35, machines, atOnce };
}

export const RELEASES = ['All at once', 'Rolling', 'Blue-green', 'Canary'] as const;
type Release = (typeof RELEASES)[number];
/** Share of visitors on the new version after `t` minutes. */
export const onNew = (k: Release, t: number) => (k === 'Rolling' ? Math.min(1, (Math.floor(t) + 1) / 20) : k === 'Canary' ? (t < 10 ? 0.01 : t < 20 ? 0.1 : t < 30 ? 0.5 : 1) : 1);
const UNDO: Record<Release, number> = { 'All at once': 12, Rolling: 5, 'Blue-green': 1, Canary: 1 };
/** A new version fails for one visitor in five. 10,000 visitors a minute. Counts failures until the old version is back. */
export function release(k: Release, notice: number) {
  let hurt = 0;
  for (let t = 0; t < notice; t++) hurt += 10000 * 0.2 * onNew(k, t);
  const share = onNew(k, notice - 1), undo = UNDO[k];
  hurt += 10000 * 0.2 * share * undo * (k === 'Rolling' ? 0.5 : 1);
  return { share, undo, hurt: Math.round(hurt) };
}

/** How quickly an error rate uses up a 30-day error budget, and which alarm it deserves. */
export function burn(slo: number, errors: number) {
  const rate = errors / (1 - slo);
  return { rate, days: 30 / rate, alarm: rate >= 6 ? 'page' : rate >= 1.001 ? 'ticket' : 'none' } as const;
}

export const STORES = ['Plain text', 'Fast hash', 'Slow hash'] as const;
export const ALPHABETS = { 'a to z': 26, 'Letters and digits': 62, 'Everything on the keyboard': 95 };
/** Average time to guess a random password with eight strong graphics cards: SHA-256 against bcrypt at cost 12. */
export function crack(how: (typeof STORES)[number], alphabet: number, length: number) {
  const perSecond = how === 'Slow hash' ? 1.2e4 : 1.7e11;
  return { perSecond, seconds: how === 'Plain text' ? 0 : alphabet ** length / 2 / perSecond };
}

const PEOPLE = ['Maria', "O'Brien", 'Chen', 'Amara', 'Lukas'];
/** A toy customer search. Glued text can break out of its quotes, a parameter cannot. */
export function lookupUser(input: string, safe: boolean) {
  const same = PEOPLE.filter((p) => p.toLowerCase() === input.trim().toLowerCase()), start = 'SELECT name FROM customers\nWHERE name = ';
  if (safe) return { before: `${start}$1;\n\n$1 = `, input, after: '', rows: same, error: false, leak: false };
  const leak = /'\s*or\s+('?)(\w+)\1\s*=\s*'?\2('?\s*--.*)?$/i.test(input), error = !leak && (input.split("'").length - 1) % 2 === 1;
  return { before: `${start}'`, input, after: "';", rows: leak ? PEOPLE : error ? [] : same, error, leak };
}

/** 41 bits of milliseconds since 2020, 10 bits of machine, 12 bits of counter. */
export function snowflake(ms: number, machine: number, seq: number) {
  const id = (BigInt(ms - Date.UTC(2020, 0, 1)) << 22n) | (BigInt(machine) << 12n) | BigInt(seq);
  return { id: id.toString(), bits: id.toString(2).padStart(64, '0') };
}

export const WORDS: [string, number][] = [['cat videos', 9.1e6], ['calendar', 7.4e6], ['calculator', 6.9e6], ['cake recipe', 3.2e6], ['camera', 2.8e6], ['cardboard castle', 4e4], ['car rental', 2.1e6], ['castle hotel', 3.1e5], ['weather', 1.4e7], ['weather tomorrow', 8.8e6], ['wedding cake', 9.4e5], ['web design', 1.2e6], ['system design', 2.6e6], ['system font', 1.9e5], ['sunset time', 1.1e6], ['sushi near me', 4.7e6], ['translate', 1.2e7], ['train times', 3.9e6], ['tea house', 2.4e5], ['map', 1.1e7], ['marathon', 8e5], ['mango lassi', 3.6e5]];
/** Follows a prefix through the letters, and returns the four most popular searches below it. */
export function suggest(prefix: string) {
  const p = prefix.trimStart().toLowerCase(), below = WORDS.filter(([w]) => w.startsWith(p));
  let depth = p.length; while (depth && !WORDS.some(([w]) => w.startsWith(p.slice(0, depth)))) depth--;
  return { depth, below: below.length, top: [...below].sort((a, b) => b[1] - a[1]).slice(0, 4) };
}

type Point = { x: number; y: number };
/** 160 cafés: most of them downtown, the rest scattered. */
export const CAFES: Point[] = Array.from({ length: 160 }, (_, i) => {
  const a = hash(`cafe a${i}`), b = hash(`cafe b${i}`);
  if (i % 4 === 0) return { x: a * 0.98 + 0.01, y: b * 0.98 + 0.01 };
  const d = 0.24 * b ** 1.4; return { x: 0.42 + d * Math.cos(a * 6.283), y: 0.4 + d * Math.sin(a * 6.283) };
});
export type Cell = Point & { s: number; n: number };
/** Splits a square into four whenever it holds more than `cap` points. */
export function quadtree(points: Point[], cap: number, x = 0, y = 0, s = 1): Cell[] {
  if (points.length <= cap || s <= 1 / 64) return [{ x, y, s, n: points.length }];
  const h = s / 2;
  return [[0, 0], [1, 0], [0, 1], [1, 1]].flatMap(([i, j]) => quadtree(points.filter((p) => +(p.x >= x + h) === i && +(p.y >= y + h) === j), cap, x + i * h, y + j * h, h));
}
/** Does a circle around `me` reach into this cell? */
export const touches = (c: Cell, me: Point, r: number) => Math.hypot(me.x - Math.min(c.x + c.s, Math.max(c.x, me.x)), me.y - Math.min(c.y + c.s, Math.max(c.y, me.y))) <= r;

export const FEEDS = ['Deliver at once', 'Collect when reading', 'Mixed'] as const;
/** Work for one post, at 200,000 deliveries a second, for readers who follow 300 people, 5 of them stars. */
export function fanout(kind: (typeof FEEDS)[number], followers: number) {
  const deliver = kind === 'Deliver at once' || (kind === 'Mixed' && followers <= 1e5), writes = deliver ? followers : 1;
  return { writes, seconds: writes / 2e5, lists: kind === 'Deliver at once' ? 1 : kind === 'Mixed' ? 6 : 300 };
}

export type Order = { id: number; side: 'Buy' | 'Sell'; price: number; qty: number; mine?: boolean };
export type Trade = { price: number; qty: number };
export const BOOK: Order[] = [[1, 'Buy', 99, 80], [2, 'Buy', 98, 50], [3, 'Buy', 99, 30], [4, 'Buy', 96, 120], [5, 'Sell', 101, 30], [6, 'Sell', 100, 20], [7, 'Sell', 101, 60], [8, 'Sell', 103, 90]].map(([id, side, price, qty]) => ({ id, side, price, qty }) as Order);
/** Best price first, then whoever came first. What is not filled joins the book. */
export function placeOrder(book: Order[], o: { side: 'Buy' | 'Sell'; price: number; qty: number }) {
  const buy = o.side === 'Buy', next = book.map((x) => ({ ...x })), trades: Trade[] = []; let left = o.qty;
  const others = next.filter((x) => x.side !== o.side && (buy ? x.price <= o.price : x.price >= o.price)).sort((a, b) => (buy ? a.price - b.price : b.price - a.price) || a.id - b.id);
  for (const x of others) { if (!left) break; const n = Math.min(left, x.qty); x.qty -= n; left -= n; trades.push({ price: x.price, qty: n }); }
  if (left) next.push({ id: Math.max(0, ...book.map((x) => x.id)) + 1, side: o.side, price: o.price, qty: left, mine: true });
  return { trades, book: next.filter((x) => x.qty > 0) };
}

export const GPU = { fixed: 18, each: 1.3 };
/** One card, bundles of n pictures: how many a second it manages and how long the slowest waits. */
export function bundle(n: number, perSecond: number) {
  const work = GPU.fixed + GPU.each * n, capacity = (n / work) * 1000, fill = ((n - 1) / perSecond) * 1000;
  return { work, capacity, fill, load: perSecond / capacity, slowest: perSecond > capacity ? Infinity : fill + 2 * work };
}

/** Memory of an 80 GB card with a model of 8 billion weights: 128 KB of notes for each token. */
export function cardMemory(users: number, tokens: number, bits: number) {
  const weights = bits, notes = (users * tokens * 131072) / 1e9, reserve = 8, room = 80 - weights - reserve;
  return { weights, reserve, notes, room, fits: Math.floor((room * 1e9) / (tokens * 131072)) };
}

/** 260 texts on a map of meanings, in twelve districts. */
export const MEANINGS: Point[] = Array.from({ length: 260 }, (_, i) => {
  const k = i % 9, cx = 0.14 + 0.72 * hash(`topic x${k}`), cy = 0.14 + 0.72 * hash(`topic y${k}`), a = hash(`text a${i}`) * 6.283, d = 0.2 * hash(`text d${i}`);
  return { x: Math.min(0.98, Math.max(0.02, cx + d * Math.cos(a))), y: Math.min(0.98, Math.max(0.02, cy + d * Math.sin(a))) };
});
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const closest = (p: Point, list: Point[]) => list.reduce((best, c, i) => (dist(p, c) < dist(p, list[best]) ? i : best), 0);
/** Centres found by k-means, always from the same start. */
export const CENTRES: Point[] = (() => {
  let c = Array.from({ length: 12 }, (_, i) => MEANINGS[i * 21]);
  for (let r = 0; r < 12; r++) c = c.map((old, i) => { const own = MEANINGS.filter((p) => closest(p, c) === i); return own.length ? { x: own.reduce((a, p) => a + p.x, 0) / own.length, y: own.reduce((a, p) => a + p.y, 0) / own.length } : old; });
  return c;
})();
export const DISTRICT = MEANINGS.map((p) => closest(p, CENTRES));
/** Looks only into the `probe` nearest districts for the ten nearest texts. */
export function probeSearch(q: Point, probe: number) {
  const open = CENTRES.map((c, i) => [dist(q, c), i]).sort((a, b) => a[0] - b[0]).slice(0, probe).map(([, i]) => i);
  const truth = MEANINGS.map((p, i) => [dist(q, p), i]).sort((a, b) => a[0] - b[0]).slice(0, 10).map(([, i]) => i);
  return { open, truth, compared: DISTRICT.filter((d) => open.includes(d)).length, found: truth.filter((i) => open.includes(DISTRICT[i])).length };
}

/** 100,000 payments, 100 of them fraud. A missed one costs 120, a wrongly stopped customer 15. */
export function fraudLine(t: number) {
  const caught = Math.round(100 * (1 - t ** 3)), stopped = Math.round(99900 * 0.1 * (1 - t) ** 5);
  return { caught, stopped, precision: caught / Math.max(1, caught + stopped), cost: (100 - caught) * 120 + stopped * 15 };
}

export const PHASES = [
  { name: 'Ask', to: 6, say: 'What must it do, for how many people, and what may never happen? Write down what you leave out.' },
  { name: 'Estimate', to: 10, say: 'Two or three sums with round numbers. After each one, say “therefore”.' },
  { name: 'Sketch', to: 20, say: 'The simplest design that works. Follow one action from beginning to end.' },
  { name: 'Go deep', to: 38, say: 'One or two difficult places. Two options, a decision, and its price.' },
  { name: 'Weaknesses', to: 45, say: 'What breaks first? How would you notice? What would you do next?' },
] as const;
/** The same 45 minutes when the task is to design classes. */
export const CLASS_PHASES = [
  { name: 'Ask', to: 5, say: 'What must it do, and what do you leave out? Write down four sentences.' },
  { name: 'Nouns and rules', to: 10, say: 'Which things have rules? Give each rule exactly one owner, and draw about five boxes.' },
  { name: 'Main path', to: 30, say: 'First write how somebody uses it from outside. Then make this one path run.' },
  { name: 'Change', to: 38, say: 'Open a follow-up question. How many places do you have to touch? What if two do it at once?' },
  { name: 'Test', to: 45, say: 'Three tests: a rule, an edge, and the main path. What would you do next?' },
] as const;
export const phaseAt = (minute: number) => { const i = PHASES.findIndex((p) => minute < p.to); return i < 0 ? PHASES.length - 1 : i; };
export const classPhaseAt = (minute: number) => { const i = CLASS_PHASES.findIndex((p) => minute < p.to); return i < 0 ? CLASS_PHASES.length - 1 : i; };

/** Load for each month, growing by `growth` percent, and the month in which it reaches the limit. */
export function forecast(now: number, growth: number, limit: number, months = 24) {
  const load = Array.from({ length: months + 1 }, (_, i) => now * (1 + growth / 100) ** i);
  return { load, full: now >= limit ? 0 : growth <= 0 ? Infinity : Math.log(limit / now) / Math.log(1 + growth / 100) };
}

export const STAGES = [
  { to: 1e3, name: 'One evening', adds: 'one server that does everything', next: 'The disk. If it dies, everything is gone, so keep a copy somewhere else.' },
  { to: 1e5, name: 'It becomes serious', adds: 'photos in object storage, a CDN, a managed database', next: 'The single server. If it dies on a Saturday, so does your product.' },
  { to: 3e6, name: 'Several of everything', adds: 'a load balancer, more servers, a cache, a queue and a copy of the database', next: 'The feed question. It asks the database for more and more on every visit.' },
  { to: 3e7, name: 'The first teams', adds: 'search and notifications as services of their own, and feeds prepared in advance', next: 'Writing. No copy helps when a single machine has to take every write.' },
  { to: 3e8, name: 'Divide', adds: 'a database in many parts, an event log and a warehouse for analysis', next: 'A single mistake, because it still reaches everybody at once.' },
  { to: Infinity, name: 'Many small worlds', adds: 'cells and regions, each a complete copy for some of the people', next: 'Something, somewhere, every minute. The system must live with it.' },
] as const;
export const stageAt = (people: number) => STAGES.findIndex((s) => people < s.to);

/** A town of 31 × 17 crossings. Two motorways run across it and two down it. A piece of street takes 60 seconds, a piece of motorway 20. */
export const TOWN = { w: 31, h: 17, across: [3, 13], down: [6, 24], from: [2, 9] as const };
export const ROUTERS = ['Look everywhere', 'Aim at the goal', 'Main roads first'] as const;
const main = (x: number, y: number) => TOWN.across.includes(y) || TOWN.down.includes(x);
/** Seconds between two neighbouring crossings. A jam blocks the middle of the upper motorway. */
export function street(x: number, y: number, x2: number, y2: number, jam: boolean) {
  const road = (y === y2 && TOWN.across.includes(y)) || (x === x2 && TOWN.down.includes(x));
  return !road ? 60 : jam && y === 3 && y2 === 3 && Math.min(x, x2) >= 10 && Math.max(x, x2) <= 20 ? 180 : 20;
}
export function findRoute(how: (typeof ROUTERS)[number], to: readonly [number, number], jam: boolean) {
  const { w, h, from } = TOWN, id = (x: number, y: number) => y * w + x, goal = id(to[0], to[1]);
  const near = (x: number, y: number, p: readonly [number, number]) => Math.abs(x - p[0]) + Math.abs(y - p[1]) <= 6;
  const guess = (x: number, y: number) => (how === 'Look everywhere' ? 0 : 20 * (Math.abs(x - to[0]) + Math.abs(y - to[1])));
  const best = new Map([[id(...from), 0]]), back = new Map<number, number>(), done = new Set<number>(), open = new Set([id(...from)]);
  while (open.size) {
    let now = -1, low = Infinity;
    for (const n of open) { const f = best.get(n)! + guess(n % w, Math.floor(n / w)); if (f < low) { low = f; now = n; } }
    open.delete(now); done.add(now);
    if (now === goal) break;
    const x = now % w, y = Math.floor(now / w);
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (a < 0 || b < 0 || a >= w || b >= h || done.has(id(a, b))) continue;
      if (how === 'Main roads first' && !main(a, b) && !near(a, b, from) && !near(a, b, to)) continue;
      const t = best.get(now)! + street(x, y, a, b, jam);
      if (t < (best.get(id(a, b)) ?? Infinity)) { best.set(id(a, b), t); back.set(id(a, b), now); open.add(id(a, b)); }
    }
  }
  const path = [goal]; while (back.has(path[0])) path.unshift(back.get(path[0])!);
  return { seen: [...done].map((n) => [n % w, Math.floor(n / w)] as const), path: path.map((n) => [n % w, Math.floor(n / w)] as const), seconds: best.get(goal)! };
}

/** Rooms already reserved on 14 nights, in a hotel with 100 rooms. The first night is a Monday. */
export const NIGHTS = [71, 74, 78, 88, 97, 99, 82, 70, 76, 83, 91, 100, 100, 85];
export function stay(arrive: number, nights: number, extra: number) {
  const sell = 100 + extra, rows = NIGHTS.slice(arrive, arrive + nights).map((r) => sell - r);
  return { sell, free: Math.max(0, Math.min(...rows)), full: rows.filter((f) => f <= 0).length };
}
/** One full night: everybody who booked comes with a chance of 92%. */
export function noShows(sold: number, rooms = 100, come = 0.92) {
  let p = (1 - come) ** sold, turned = 0, empty = 0;
  for (let k = 0; k <= sold; k++) { if (k > rooms) turned += p; else empty += p * (rooms - k); p *= ((sold - k) / (k + 1)) * (come / (1 - come)); }
  return { turned, empty };
}

/** Two threads that each read a number, add one and write it back. Each call lets one thread do one step. */
export type Racer = { step: number; seen: number | null };
export type Race = { value: number; threads: [Racer, Racer]; holder: 0 | 1 | null; log: string[] };
export const freshRace = (): Race => ({ value: 6, threads: [{ step: 0, seen: null }, { step: 0, seen: null }], holder: null, log: [] });
export const raceSteps = (locked: boolean) => (locked ? ['take the lock', 'read', 'add one', 'write', 'open the lock'] : ['read', 'add one', 'write']);
export function raceStep(r: Race, who: 0 | 1, locked: boolean): Race {
  const steps = raceSteps(locked), me = r.threads[who], todo = steps[me.step], name = who ? 'Ben' : 'Ana';
  if (!todo) return r;
  if (todo === 'take the lock' && r.holder !== null) return { ...r, log: [...r.log, `${name} waits at the lock`] };
  const seen = todo === 'read' ? r.value : todo === 'add one' ? me.seen! + 1 : me.seen;
  const said = todo === 'read' ? `reads ${seen}` : todo === 'add one' ? `works out ${seen}` : todo === 'write' ? `writes ${seen}` : todo === 'take the lock' ? 'takes the lock' : 'opens the lock';
  const threads = r.threads.map((t, i) => (i === who ? { step: t.step + 1, seen } : t)) as Race['threads'];
  return { value: todo === 'write' ? seen! : r.value, threads, holder: todo === 'take the lock' ? who : todo === 'open the lock' ? null : r.holder, log: [...r.log, `${name} ${said}`] };
}

/** The drinks machine from lld/vending_machine.py, made smaller: one drink for 130, and always enough change. */
export type Vend = { state: 'Waiting' | 'Paying' | 'Out of order'; credit: number; says: string; count: number };
export const VEND_PRICE = 130;
export const freshVend = (): Vend => ({ state: 'Waiting', credit: 0, count: 3, says: 'Good day. Water costs 130.' });
export function vend(v: Vend, button: 'coin 100' | 'coin 50' | 'water' | 'cancel' | 'technician'): Vend {
  const no = (says: string) => ({ ...v, says });
  if (button === 'technician') return v.state === 'Out of order' ? { ...freshVend(), says: 'Repaired and filled up.' } : { ...v, state: 'Out of order', credit: 0, says: v.credit ? `The technician gives back ${v.credit} and closes the machine.` : 'The technician closes the machine.' };
  if (v.state === 'Out of order') return no('Not now. In this state, no button does anything.');
  if (button.startsWith('coin')) { const credit = v.credit + +button.slice(5); return { ...v, state: 'Paying', credit, says: `Credit: ${credit}.` }; }
  if (v.state === 'Waiting') return no(button === 'cancel' ? 'There is nothing to cancel.' : 'Please insert a coin first.');
  if (button === 'cancel') return { ...v, state: 'Waiting', credit: 0, says: `Here are your ${v.credit} back.` };
  if (!v.count) return no('Sold out. Your money is still here.');
  if (v.credit < VEND_PRICE) return no(`${VEND_PRICE - v.credit} more, please.`);
  return { state: 'Waiting', credit: 0, count: v.count - 1, says: `Here is your water${v.credit > VEND_PRICE ? `, and ${v.credit - VEND_PRICE} change` : ''}.` };
}

/** Dice that fall the same way every time. */
const seeded = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Three lifts in a house with ten floors, moved exactly like lld/elevator.py. Both rules get the same passengers. */
export const LIFT_RULES = ['Nearest', 'On the way'] as const;
export const FLOORS = 10;
export type LiftFrame = { at: number[]; open: boolean[]; riding: number[]; waiting: number[]; served: number; wait: number };
export function runLifts(rule: (typeof LIFT_RULES)[number], busy: number, ticks = 240): LiftFrame[] {
  type Person = { from: number; to: number; born: number; lift: number; way: number };
  const dice = seeded(11), lifts = [0, 4, 9].map((floor) => ({ floor, way: 0, stops: new Set<number>(), riders: [] as Person[] }));
  let waiting: Person[] = [], served = 0, waited = 0;
  const frames: LiftFrame[] = [];
  for (let t = 0; t < ticks; t++) {
    // The dice are thrown in every tick, so the passengers do not depend on the rule.
    const comes = dice() < busy / 100, a = dice(), b = dice(), low = dice() < 0.35;
    if (comes) {
      const from = low ? 0 : Math.floor(a * FLOORS), to = (from + 1 + Math.floor(b * (FLOORS - 1))) % FLOORS, way = Math.sign(to - from);
      const cost = lifts.map((l) => { const d = Math.abs(l.floor - from); return rule === 'Nearest' || !l.way ? d : (from - l.floor) * l.way >= 0 && l.way === way ? d + l.stops.size : d + FLOORS + l.stops.size; });
      const lift = cost.indexOf(Math.min(...cost)); lifts[lift].stops.add(from); waiting.push({ from, to, born: t, lift, way });
    }
    const open = lifts.map((l, i) => {
      if (l.stops.delete(l.floor)) {
        l.riders = l.riders.filter((p) => p.to !== l.floor);
        const inn = waiting.filter((p) => p.lift === i && p.from === l.floor); waiting = waiting.filter((p) => !inn.includes(p));
        for (const p of inn) { l.riders.push(p); l.stops.add(p.to); served++; waited += t - p.born; }
        return true;
      }
      if (!l.stops.size) { l.way = 0; return false; }
      const above = [...l.stops].some((s) => s > l.floor), below = [...l.stops].some((s) => s < l.floor);
      if (!(l.way > 0 ? above : l.way < 0 ? below : false)) l.way = above ? 1 : -1;
      l.floor += l.way; return false;
    });
    frames.push({ at: lifts.map((l) => l.floor), open, riding: lifts.map((l) => l.riders.length), waiting: Array.from({ length: FLOORS }, (_, f) => waiting.filter((p) => p.from === f).length), served, wait: served ? waited / served : 0 });
  }
  return frames;
}
