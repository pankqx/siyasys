/**
 * The isometric drawing kit behind every picture on SIYASYS.
 *
 * World axes: +x runs down-right, +y runs down-left, +z runs up.
 * Every shape is a list of faces. A face is an SVG path string plus a tone
 * name ("wall-t" = the lit top of the wall material), so the same shapes can be
 * printed as SVG at build time or painted on a canvas in the browser.
 */
export const U = 40;
const C = Math.sqrt(3) / 2;

export type Mat = 'wall' | 'roof' | 'acc' | 'gnd' | 'path' | 'water' | 'dark' | 'lit' | 'white' | 'leaf';
export type Tone = `${Mat}-${'t' | 'l' | 'r'}`;
export type Face = { d: string; t: Tone };
export type Pt = [number, number];

export const P = (x: number, y: number, z = 0): Pt => [(x - y) * C * U, ((x + y) / 2 - z) * U];
const n = (v: number) => Math.round(v * 10) / 10;
const poly = (pts: Pt[]) => 'M' + pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L') + 'Z';

/** Ellipse radii of a ground circle of radius 1. */
const RX = Math.sqrt(1.5) * U;
const RY = Math.SQRT1_2 * U;

export function box(x: number, y: number, z: number, w: number, d: number, h: number, m: Mat): Face[] {
  const [x0, x1, y0, y1, z1] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + h];
  return [
    { d: poly([P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z), P(x0, y1, z)]), t: `${m}-l` },
    { d: poly([P(x1, y1, z1), P(x1, y0, z1), P(x1, y0, z), P(x1, y1, z)]), t: `${m}-r` },
    { d: poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)]), t: `${m}-t` },
  ];
}

export function cyl(x: number, y: number, z: number, r: number, h: number, m: Mat): Face[] {
  const [cx, b] = P(x, y, z);
  const [, t] = P(x, y, z + h);
  const rx = r * RX, ry = r * RY;
  const top = `M${n(cx - rx)} ${n(t)}A${n(rx)} ${n(ry)} 0 1 0 ${n(cx + rx)} ${n(t)}A${n(rx)} ${n(ry)} 0 1 0 ${n(cx - rx)} ${n(t)}Z`;
  return [
    { d: `M${n(cx - rx)} ${n(t)}V${n(b)}A${n(rx)} ${n(ry)} 0 0 0 ${n(cx)} ${n(b + ry)}V${n(t)}Z`, t: `${m}-l` },
    { d: `M${n(cx + rx)} ${n(t)}V${n(b)}A${n(rx)} ${n(ry)} 0 0 1 ${n(cx)} ${n(b + ry)}V${n(t)}Z`, t: `${m}-r` },
    { d: top, t: `${m}-t` },
  ];
}

export function cone(x: number, y: number, z: number, r: number, h: number, m: Mat): Face[] {
  const [cx, b] = P(x, y, z);
  const t = b - h * U, rx = r * RX, ry = r * RY;
  return [
    { d: `M${n(cx)} ${n(t)}L${n(cx - rx)} ${n(b)}A${n(rx)} ${n(ry)} 0 0 0 ${n(cx)} ${n(b + ry)}Z`, t: `${m}-l` },
    { d: `M${n(cx)} ${n(t)}L${n(cx + rx)} ${n(b)}A${n(rx)} ${n(ry)} 0 0 1 ${n(cx)} ${n(b + ry)}Z`, t: `${m}-r` },
  ];
}

export function dome(x: number, y: number, z: number, r: number, m: Mat): Face[] {
  const [cx, b] = P(x, y, z);
  const rx = r * RX, ry = r * RY;
  return [
    { d: `M${n(cx - rx)} ${n(b)}A${n(rx)} ${n(rx)} 0 0 1 ${n(cx + rx)} ${n(b)}A${n(rx)} ${n(ry)} 0 0 1 ${n(cx - rx)} ${n(b)}Z`, t: `${m}-r` },
    { d: `M${n(cx - rx)} ${n(b)}A${n(rx)} ${n(rx)} 0 0 1 ${n(cx)} ${n(b - rx)}Q${n(cx + rx * 0.35)} ${n(b - rx * 0.3)} ${n(cx)} ${n(b + ry)}A${n(rx)} ${n(ry)} 0 0 1 ${n(cx - rx)} ${n(b)}Z`, t: `${m}-l` },
    { d: `M${n(cx - rx * 0.62)} ${n(b - rx * 0.62)}Q${n(cx - rx * 0.2)} ${n(b - rx * 1.02)} ${n(cx + rx * 0.2)} ${n(b - rx * 0.88)}Q${n(cx - rx * 0.25)} ${n(b - rx * 0.8)} ${n(cx - rx * 0.62)} ${n(b - rx * 0.62)}Z`, t: `${m}-t` },
  ];
}

export function pyramid(x: number, y: number, z: number, w: number, h: number, m: Mat): Face[] {
  const a = P(x, y, z + h), s = w / 2;
  return [
    { d: poly([a, P(x - s, y + s, z), P(x + s, y + s, z)]), t: `${m}-l` },
    { d: poly([a, P(x + s, y + s, z), P(x + s, y - s, z)]), t: `${m}-r` },
  ];
}

/** An opening painted on the left (y+) or right (x+) side of a block. `u` is the centre along that side. */
export function opening(side: 'l' | 'r', at: number, u: number, z: number, w: number, h: number, m: Mat = 'dark', arched = true): Face {
  const on = (a: number, b: number) => (side === 'l' ? P(a, at, b) : P(at, a, b));
  const pts: Pt[] = [on(u - w / 2, z)];
  if (arched) for (let i = 0; i <= 8; i++) {
    const a = Math.PI - (Math.PI * i) / 8;
    pts.push(on(u + (Math.cos(a) * w) / 2, z + h - w / 2 + (Math.sin(a) * w) / 2));
  } else pts.push(on(u - w / 2, z + h), on(u + w / 2, z + h));
  pts.push(on(u + w / 2, z));
  return { d: poly(pts), t: `${m}-${side}` };
}

/** What each part of a system looks like in the SIYASYS world. */
export const KINDS = {
  person: 1.5, crowd: 1.4, phone: 1.4, server: 2.5, big: 3.9, gate: 2.2, cache: 1.7, db: 1.7, replica: 1.5,
  queue: 1.1, worker: 1.3, cdn: 2.9, dns: 2.4, store: 1.6, wall: 1.3, service: 1.8, clock: 2.6, tree: 1.2,
} as const;
export type Kind = keyof typeof KINDS;

export function shape(kind: Kind, x: number, y: number): Face[] {
  const windows = (w: number, z0: number, floors: number, gap = 0.55): Face[] => {
    const f: Face[] = [];
    for (let i = 0; i < floors; i++) for (const o of [-0.2, 0.2]) {
      f.push(opening('l', y + w / 2, x + o, z0 + i * gap, 0.16, 0.32, 'lit'));
      f.push(opening('r', x + w / 2, y + o, z0 + i * gap, 0.16, 0.32, 'lit'));
    }
    return f;
  };
  const folk = (px: number, py: number, s = 1, m: Mat = 'white'): Face[] => {
    const [cx, cy] = P(px, py, 0.72 * s), r = 0.15 * U * s;
    return [
      ...cone(px, py, 0, 0.22 * s, 0.8 * s, m),
      { d: `M${n(cx - r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 0 ${n(cx + r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 0 ${n(cx - r)} ${n(cy)}Z`, t: 'dark-l' },
      ...cone(px, py, 0.8 * s, 0.13 * s, 0.46 * s, 'roof'),
    ];
  };
  switch (kind) {
    case 'person': return folk(x, y, 1.15);
    case 'crowd': return [...folk(x - 0.35, y - 0.3), ...folk(x + 0.35, y - 0.3, 0.9, 'acc'), ...folk(x - 0.3, y + 0.35, 0.9, 'acc'), ...folk(x + 0.35, y + 0.35)];
    case 'phone': return [...box(x, y, 0, 0.75, 0.16, 1.3, 'dark'), opening('l', y + 0.08, x, 0.16, 0.6, 1.0, 'lit', false), ...folk(x + 0.5, y + 0.45, 0.7)];
    case 'server': return [...box(x, y, 0, 1, 1, 0.18, 'roof'), ...box(x, y, 0.18, 0.84, 0.84, 1.6, 'wall'), ...windows(0.84, 0.85, 1), opening('l', y + 0.42, x, 0.18, 0.28, 0.5), opening('r', x + 0.42, y, 0.18, 0.28, 0.5), ...box(x, y, 1.78, 1, 1, 0.14, 'roof'), ...dome(x, y, 1.92, 0.34, 'roof')];
    case 'big': return [...box(x, y, 0, 1.2, 1.2, 0.2, 'roof'), ...box(x, y, 0.2, 1.04, 1.04, 1.5, 'wall'), ...windows(1.04, 0.85, 1), opening('l', y + 0.52, x, 0.2, 0.32, 0.56), opening('r', x + 0.52, y, 0.2, 0.32, 0.56), ...box(x, y, 1.7, 1.18, 1.18, 0.14, 'roof'), ...box(x, y, 1.84, 0.8, 0.8, 1.2, 'wall'), ...windows(0.8, 2.1, 1), ...box(x, y, 3.04, 0.94, 0.94, 0.12, 'roof'), ...dome(x, y, 3.16, 0.32, 'roof')];
    case 'gate': return [...box(x, y, 0, 1.24, 0.6, 1.7, 'acc'), opening('l', y + 0.3, x, 0, 0.62, 1.2), opening('r', x + 0.62, y, 0.3, 0.2, 0.9), ...box(x, y, 1.7, 1.4, 0.76, 0.16, 'roof'), ...pyramid(x, y, 1.86, 0.36, 0.4, 'roof')];
    case 'cache': return [...box(x, y, 0, 0.9, 0.9, 0.8, 'acc'), opening('l', y + 0.45, x, 0.12, 0.5, 0.52, 'lit'), opening('r', x + 0.45, y, 0.12, 0.5, 0.52, 'lit'), ...pyramid(x, y, 0.8, 1.14, 0.8, 'roof')];
    case 'db': return [0, 0.44, 0.88].flatMap((z) => [...cyl(x, y, z, 0.5, 0.36, 'wall'), ...cyl(x, y, z + 0.36, 0.44, 0.08, 'roof')]).concat(dome(x, y, 1.32, 0.3, 'roof'));
    case 'replica': return [0, 0.4].flatMap((z) => [...cyl(x, y, z, 0.44, 0.32, 'wall'), ...cyl(x, y, z + 0.32, 0.38, 0.08, 'acc')]);
    case 'queue': return [...box(x, y, 0, 1.4, 0.6, 0.5, 'wall'), ...[-0.42, 0, 0.42].map((o) => opening('l', y + 0.3, x + o, 0, 0.26, 0.38)), ...[-0.42, 0, 0.42].flatMap((o) => box(x + o, y, 0.5, 0.3, 0.34, 0.22, 'roof'))];
    case 'worker': return [...box(x, y, 0, 0.7, 0.7, 0.62, 'wall'), opening('l', y + 0.35, x, 0, 0.26, 0.42), opening('r', x + 0.35, y, 0.18, 0.2, 0.28, 'lit'), ...pyramid(x, y, 0.62, 0.84, 0.46, 'acc')];
    case 'cdn': return [...cyl(x, y, 0, 0.5, 0.2, 'roof'), ...cone(x, y, 0.2, 0.42, 3.6, 'wall').slice(0, 0), ...cyl(x, y, 0.2, 0.32, 1.5, 'wall'), ...cyl(x, y, 0.8, 0.335, 0.3, 'acc'), ...cyl(x, y, 1.7, 0.42, 0.1, 'roof'), ...cyl(x, y, 1.8, 0.24, 0.34, 'lit'), ...dome(x, y, 2.14, 0.3, 'roof')];
    case 'dns': return [...box(x, y, 0, 0.8, 0.8, 0.2, 'roof'), ...box(x, y, 0.2, 0.4, 0.4, 1.4, 'wall'), ...box(x + 0.1, y + 0.1, 1.05, 0.95, 0.16, 0.24, 'acc'), ...box(x + 0.1, y + 0.1, 1.38, 0.16, 0.95, 0.2, 'roof'), ...pyramid(x, y, 1.6, 0.5, 0.5, 'roof')];
    case 'store': return [...box(x, y, 0, 1.2, 1.2, 0.36, 'wall'), ...box(x - 0.12, y - 0.12, 0.36, 0.9, 0.9, 0.36, 'acc'), ...box(x - 0.24, y - 0.24, 0.72, 0.6, 0.6, 0.36, 'wall'), ...pyramid(x - 0.24, y - 0.24, 1.08, 0.6, 0.4, 'roof'), opening('l', y + 0.6, x, 0, 0.4, 0.3), opening('r', x + 0.6, y, 0, 0.4, 0.3)];
    case 'wall': return [...box(x, y, 0, 0.36, 1.5, 0.95, 'roof'), ...[-0.6, -0.2, 0.2, 0.6].flatMap((o) => box(x, y + o, 0.95, 0.36, 0.22, 0.22, 'roof')), opening('r', x + 0.18, y, 0, 0.42, 0.7)];
    case 'service': return [...box(x, y, 0, 0.9, 0.9, 1, 'wall'), opening('l', y + 0.45, x, 0, 0.3, 0.55), opening('r', x + 0.45, y, 0.3, 0.3, 0.42, 'lit'), ...dome(x, y, 1, 0.36, 'acc')];
    case 'clock': return [...box(x, y, 0, 0.8, 0.8, 1.7, 'wall'), opening('l', y + 0.4, x, 1, 0.44, 0.44, 'lit'), opening('r', x + 0.4, y, 1, 0.44, 0.44, 'lit'), ...box(x, y, 1.7, 0.94, 0.94, 0.1, 'roof'), ...pyramid(x, y, 1.8, 0.86, 0.75, 'roof')];
    case 'tree': return [...cyl(x, y, 0, 0.06, 0.3, 'dark'), ...cone(x, y, 0.22, 0.24, 0.9, 'leaf')];
  }
}

/** The floating slab a building stands on. */
export const slab = (x: number, y: number, s = 1.6, h = 0.32, m: Mat = 'gnd'): Face[] => box(x, y, -h, s, s, h, m);
