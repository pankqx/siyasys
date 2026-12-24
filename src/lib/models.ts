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
