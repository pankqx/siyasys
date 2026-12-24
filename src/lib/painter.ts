/** Paints isometric worlds on a canvas. Used where the world must grow, fail or carry live traffic. */
import { P, U, shape, slab, type Face, type Kind, type Mat, type Pt, type Tone } from './iso.ts';
import { road } from './scene.ts';
import { mix, type Tones } from './palette.ts';

export type Painted = { p: Path2D; t: Tone }[];
export const compile = (f: Face[]): Painted => f.map((x) => ({ p: new Path2D(x.d), t: x.t }));

export type Building = { id: string; kind: Kind; x: number; y: number; stage: number; base: Painted; body: Painted; order: number };
export const building = (id: string, kind: Kind, x: number, y: number, stage = 0): Building => ({
  id, kind, x, y, stage, base: kind === 'tree' ? [] : compile(slab(x, y)), body: compile(shape(kind, x, y)), order: x + y,
});

export type Road = { pts: [number, number][]; px: Pt[]; len: number; stage: number; face: Painted; w: number };
export function makeRoad(pts: [number, number][], stage = 0, w = 1): Road {
  const px = pts.map(([x, y]) => P(x, y, 0.12));
  let len = 0;
  for (let i = 1; i < px.length; i++) len += Math.hypot(px[i][0] - px[i - 1][0], px[i][1] - px[i - 1][1]);
  return { pts, px, len, stage, face: compile(road(pts)), w };
}
export function along(r: Pick<Road, 'px' | 'len'>, t: number): Pt {
  let d = Math.max(0, Math.min(1, t)) * r.len;
  for (let i = 1; i < r.px.length; i++) {
    const [ax, ay] = r.px[i - 1], [bx, by] = r.px[i], l = Math.hypot(bx - ax, by - ay);
    if (d <= l || i === r.px.length - 1) { const k = l ? d / l : 0; return [ax + (bx - ax) * k, ay + (by - ay) * k]; }
    d -= l;
  }
  return r.px[0];
}

const HOT: Partial<Record<Mat, string>> = { wall: '#e2452f' };
export function fill(c: CanvasRenderingContext2D, faces: Painted, tones: Tones, heat = 0, dead = false) {
  for (const f of faces) {
    let col = tones[f.t];
    if (dead) col = mix(col, '#4a5560', 0.75);
    else if (heat > 0 && f.t.startsWith('wall')) col = mix(col, HOT.wall!, heat * (f.t === 'wall-r' ? 0.95 : 0.8));
    c.fillStyle = c.strokeStyle = col;
    c.fill(f.p);
    c.stroke(f.p);
  }
}

/** Sizes a canvas to its box, returning CSS pixels. */
export function fit(cv: HTMLCanvasElement): { w: number; h: number; k: number } {
  const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
  return { w, h, k };
}
export { P, U };
