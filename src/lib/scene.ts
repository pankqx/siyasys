/**
 * Turns a few plain lines into an animated diagram.
 *
 *   you: person 0,0 "You"
 *   app: server 3,0 "Server"
 *   you > app "asks for a page"     one step of the journey, played in order
 *   you ~ app                       a steady stream of traffic
 *   you x app "blocked"             a broken road
 *
 * Words after a node's label can be "dead" or "hot".
 */
import { P, U, KINDS, shape, slab, box, type Face, type Kind, type Pt } from './iso.ts';

export type Node = { id: string; kind: Kind; x: number; y: number; label: string; state?: string };
export type Edge = { a: string; b: string; op: '>' | '~' | 'x'; label?: string; heavy?: boolean };
export type Parsed = { nodes: Node[]; edges: Edge[] };

export function parse(src: string): Parsed {
  const nodes: Node[] = [], edges: Edge[] = [];
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const nd = line.match(/^(\w+):\s*(\w+)\s+(-?[\d.]+)\s*,\s*(-?[\d.]+)(?:\s+"([^"]*)")?(?:\s+(dead|hot))?$/);
    if (nd) {
      if (!(nd[2] in KINDS)) throw new Error(`Scene: unknown kind "${nd[2]}" in: ${line}`);
      nodes.push({ id: nd[1], kind: nd[2] as Kind, x: +nd[3], y: +nd[4], label: nd[5] ?? '', state: nd[6] });
      continue;
    }
    const ed = line.match(/^(\w+)\s*([>~x])\s*(\w+)(?:\s+"([^"]*)")?$/);
    if (!ed) throw new Error(`Scene: cannot read line: ${line}`);
    edges.push({ a: ed[1], op: ed[2] as Edge['op'], b: ed[3], label: ed[4] });
  }
  for (const e of edges) for (const id of [e.a, e.b]) if (!nodes.some((k) => k.id === id)) throw new Error(`Scene: no node called "${id}"`);
  return { nodes, edges };
}

type Spot = { x: number; y: number };
const crosses = (pts: [number, number][], n: Spot) => pts.slice(1).some(([x, y], i) => {
  const [px, py] = pts[i], near = (v: number, p: number, q: number) => v > Math.min(p, q) - 0.8 && v < Math.max(p, q) + 0.8;
  return near(n.x, px, x) && near(n.y, py, y);
});
/**
 * Roads follow the grid and never run through a third building. The corner is
 * chosen the same way in both directions, so replies reuse the road. `fan` turns
 * early, which gives each branch its own lane when one building feeds several.
 */
export function route(a: Spot, b: Spot, others: Spot[] = [], fan = false): [number, number][] {
  const first = a.x < b.x || (a.x === b.x && a.y < b.y);
  const [s, e] = first ? [a, b] : [b, a];
  const ways: [number, number][][] = a.x === b.x || a.y === b.y ? [[[s.x, s.y], [e.x, e.y]]] : [[[s.x, s.y], [e.x, s.y], [e.x, e.y]], [[s.x, s.y], [s.x, e.y], [e.x, e.y]]];
  if (fan) ways.reverse();
  const pts = ways.find((w) => !others.some((o) => crosses(w, o)));
  if (!pts) throw new Error(`Scene: the road from ${a.x},${a.y} to ${b.x},${b.y} would run through another building. Move one of them.`);
  return first ? pts : [...pts].reverse();
}

export function road(pts: [number, number][], w = 0.3): Face[] {
  const f: Face[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    f.push(...box((ax + bx) / 2, (ay + by) / 2, -0.14, Math.abs(bx - ax) + w, Math.abs(by - ay) + w, 0.14, 'path'));
  }
  return f;
}

export type Drawn = {
  view: [number, number, number, number];
  roads: Face[][]; buildings: { node: Node; faces: Face[] }[];
  orbs: { d: string; op: Edge['op']; step: number; len: number; heavy?: boolean }[];
  steps: number;
  labels: { x: number; y: number; text: string; state?: string }[];
  /** Words beside a road. Several steps on the same road share one card. */
  notes: { x: number; y: number; road: number; left: boolean; leg: [Pt, Pt]; lines: { step?: number; text: string; from: string; to: string }[] }[];
  crosses: Pt[];
};

export function draw({ nodes, edges }: Parsed): Drawn {
  const by = Object.fromEntries(nodes.map((k) => [k.id, k]));
  const seen = new Set<string>(), roads: Face[][] = [], crosses: Pt[] = [];
  const labels: Drawn['labels'] = [], orbs: Drawn['orbs'] = [];
  const steps = edges.filter((e) => e.op === '>').length;
  let step = 0;
  const notes = new Map<string, Drawn['notes'][number]>();
  const near = (id: string, right: boolean) => new Set(edges.filter((e) => e.a === id || e.b === id).map((e) => by[e.a === id ? e.b : e.a]).filter((k) => (right ? k.x > by[id].x : k.x < by[id].x))).size;
  const corners: Pt[] = [];
  for (const e of edges) {
    const [s, t] = by[e.a].x < by[e.b].x ? [e.a, e.b] : [e.b, e.a];
    const pts = route(by[e.a], by[e.b], nodes.filter((k) => k.id !== e.a && k.id !== e.b && k.kind !== 'tree'), near(s, true) > near(t, false));
    corners.push(...pts.map(([x, y]) => P(x, y)));
    const key = [e.a, e.b].sort().join();
    if (!seen.has(key)) { seen.add(key); roads.push(road(pts)); }
    const px = pts.map(([x, y]) => P(x, y, 0.12));
    let len = 0;
    for (let i = 1; i < px.length; i++) len += Math.hypot(px[i][0] - px[i - 1][0], px[i][1] - px[i - 1][1]);
    if (e.op === '>') step++;
    if (e.op !== 'x') orbs.push({ d: 'M' + px.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L'), op: e.op, step: step - 1, len, heavy: e.heavy });
    // Middle of the longest leg.
    let bi = 1, bl = 0;
    for (let i = 1; i < px.length; i++) { const l = Math.hypot(px[i][0] - px[i - 1][0], px[i][1] - px[i - 1][1]); if (l > bl) { bl = l; bi = i; } }
    const mid: Pt = [(px[bi][0] + px[bi - 1][0]) / 2, (px[bi][1] + px[bi - 1][1]) / 2];
    if (e.op === 'x') crosses.push(mid);
    if (e.label) {
      // The card floats above the building at the lower end of the road, so it never hides it.
      const low = px[bi][1] > px[bi - 1][1] ? bi : bi - 1, end = nodes.find((k) => k.x === pts[low][0] && k.y === pts[low][1]);
      const top = end ? px[low][1] - KINDS[end.kind] * U : mid[1];
      if (!notes.has(key)) notes.set(key, { x: mid[0], y: Math.min(mid[1] - 14, top - 2), road: mid[1], leg: [px[bi - 1], px[bi]], left: (px[bi][0] - px[bi - 1][0]) * (px[bi][1] - px[bi - 1][1]) < 0, lines: [] });
      notes.get(key)!.lines.push({ text: e.label, step: e.op === '>' ? step : undefined, from: by[e.a].label, to: by[e.b].label });
    }
  }
  const buildings = [...nodes].sort((a, b) => a.x + a.y - b.x - b.y || a.x - b.x).map((node) => ({ node, faces: [...(node.kind === 'tree' ? [] : slab(node.x, node.y)), ...shape(node.kind, node.x, node.y)] }));
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (p: Pt) => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); };
  for (const k of nodes) {
    grow(P(k.x + 0.8, k.y - 0.8)); grow(P(k.x - 0.8, k.y + 0.8)); grow(P(k.x + 0.8, k.y + 0.8, -0.32)); grow(P(k.x - 0.1, k.y - 0.1, KINDS[k.kind]));
    if (k.label) { const p = P(k.x + 0.8, k.y + 0.8, -0.32); labels.push({ x: p[0], y: p[1] + 14, text: k.label, state: k.state }); grow([p[0], p[1] + 34]); }
  }
  corners.forEach(grow);
  for (const l of notes.values()) grow([l.x + (l.left ? -80 : 80), l.y - 8 - l.lines.length * 15]);
  const pad = U * 0.7;
  return { view: [x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2], roads, buildings, orbs, steps, labels, notes: [...notes.values()], crosses };
}
