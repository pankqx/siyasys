/**
 * Step-by-step scenes. A story has one map with all of its buildings, and each
 * step says which of them are standing and what moves between them:
 *
 *   map:   u crowd 0,0 "Visitors"
 *          s server 4,0 "Server"
 *   show:  u s=92 u~~s            two buildings, the server 92% busy, heavy traffic
 *
 * In `show`:  s! hot   s- dead   s=80 how busy   s"New label"
 *             u~s traffic   u~~s heavy traffic   u>s"asks" one numbered step   u#s broken road
 */
import { P, KINDS, type Kind } from './iso.ts';
import { draw, type Drawn, type Edge, type Node } from './scene.ts';

export type Figure = [value: string, label: string, mood?: 'bad' | 'good'];
export type Ask = { q: string; options: [text: string, why: string][] }; // the first option is right, and the page mixes them
export type Shot = { title: string; text: string; show: string; figs?: Figure[]; ask?: Ask };
export type Stop = Shot & { who: string; add: [what: string, why: string][]; skip: string[]; next: string };
export type Story = { slug: string; title: string; idea: string; look: string; map: string; shots: Shot[]; lessons: string[] };
export type Product = Omit<Story, 'shots'> & { shots: Stop[] };

export type View = [number, number, number, number];
export type Meter = { x: number; y: number; id: string; busy: number };
export type Picture = Drawn & { meters: Meter[]; names: Record<string, string> };

export function picture(map: string, show: string): Picture {
  const places: Record<string, Node> = {};
  for (const line of map.trim().split('\n')) {
    const m = line.trim().match(/^(\w+) (\w+) (-?[\d.]+),(-?[\d.]+)(?: "([^"]*)")?$/);
    if (!m || !(m[2] in KINDS)) throw new Error(`Story: cannot read this line of the map: ${line}`);
    places[m[1]] = { id: m[1], kind: m[2] as Kind, x: +m[3], y: +m[4], label: m[5] ?? '' };
  }
  const nodes: Node[] = [], edges: Edge[] = [], busy: Record<string, number> = {};
  const rest = show.replace(/(\w+)(?:(~~|~|>|#)(\w+)|(?:=(\d+))?([!-])?)(?:"([^"]*)")?(?=\s|$)/g, (_, a, op, b, load, state, label) => {
    if (op) edges.push({ a, b, op: op === '#' ? 'x' : op[0], heavy: op === '~~', label });
    else {
      if (!places[a]) throw new Error(`Story: "${a}" is not on the map, in: ${show}`);
      if (load) busy[a] = +load;
      nodes.push({ ...places[a], label: label ?? places[a].label, state: state === '-' ? 'dead' : state === '!' || +load >= 100 ? 'hot' : undefined });
    }
    return '';
  });
  if (rest.trim()) throw new Error(`Story: cannot read "${rest.trim()}" in: ${show}`);
  for (const e of edges) for (const id of [e.a, e.b]) if (!nodes.some((n) => n.id === id)) throw new Error(`Story: a road leads to "${id}", which is not standing, in: ${show}`);
  const g = draw({ nodes, edges });
  const meters = nodes.filter((n) => n.id in busy).map((n) => { const [x, y] = P(n.x, n.y, KINDS[n.kind]); return { id: n.id, x, y: y - 12, busy: busy[n.id] }; });
  for (const m of meters) { const top = m.y - 24; if (top < g.view[1]) { g.view[3] += g.view[1] - top; g.view[1] = top; } }
  return { ...g, meters, names: Object.fromEntries(nodes.map((n) => [n.id, n.label])) };
}

/** Where the camera stands for each picture. All views have the same shape, so the page never jumps, and a single building is not blown up to fill it. */
export function cameras(all: Picture[]): View[] {
  const x0 = Math.min(...all.map((p) => p.view[0])), y0 = Math.min(...all.map((p) => p.view[1]));
  const w = Math.max(...all.map((p) => p.view[0] + p.view[2])) - x0, h = Math.max(...all.map((p) => p.view[1] + p.view[3])) - y0;
  const shape = Math.min(1.75, Math.max(1.15, w / h)), full = Math.max(w, h * shape);
  return all.map(({ view: [x, y, vw, vh] }) => { const cw = Math.max(vw, vh * shape, full * 0.62), ch = cw / shape; return [x + vw / 2 - cw / 2, y + vh / 2 - ch / 2, cw, ch]; });
}

/** Seconds that a step stays when the story plays by itself: time to read it, and a moment to look. */
export const stay = (s: Shot) => Math.round(3 + `${s.title} ${s.text}`.split(/\s+/).length / 3.2);
