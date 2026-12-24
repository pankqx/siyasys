import type { Mat, Tone } from './iso.ts';

type Seed = { sky: [string, string]; wall: string; roof: string; acc: string; gnd: string; shade: string; night?: boolean };
export type Tones = Record<Tone, string> & { sky0: string; sky1: string; orb: string; ink: string; night: boolean };

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function mix(a: string, b: string, t: number): string {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/** One sky per part of the course. The day passes as you learn: dawn for the basics, deep night for mastery. */
export const SEEDS: Seed[] = [
  { sky: ['#ffd9b8', '#f7a48b'], wall: '#fff1df', roof: '#d8503f', acc: '#2f8f8b', gnd: '#f3c08f', shade: '#7a3350' },
  { sky: ['#ffe9b0', '#f9bd72'], wall: '#fff6e2', roof: '#1f7a80', acc: '#e4572e', gnd: '#f0b061', shade: '#6d3a3c' },
  { sky: ['#d9f3df', '#8fd3bf'], wall: '#fdf7e4', roof: '#e8643c', acc: '#f2b632', gnd: '#6fbf9f', shade: '#1d5560' },
  { sky: ['#c9f1f0', '#6cc7d1'], wall: '#fffaf0', roof: '#f0693e', acc: '#ffc93c', gnd: '#4fb0b5', shade: '#14506b' },
  { sky: ['#cfe8ff', '#6fb1ea'], wall: '#ffffff', roof: '#2458a6', acc: '#ff8a5b', gnd: '#5a9bd8', shade: '#153a75' },
  { sky: ['#bfe3f7', '#4a9fd0'], wall: '#fff4dc', roof: '#c8433c', acc: '#ffd25e', gnd: '#3d8bbd', shade: '#0f3a63' },
  { sky: ['#e6f0c2', '#a5c763'], wall: '#fffbe6', roof: '#c2502b', acc: '#267f7a', gnd: '#86ab46', shade: '#2f5134' },
  { sky: ['#fbe3a2', '#eda648'], wall: '#fff7df', roof: '#8c2f39', acc: '#28788c', gnd: '#dd8f35', shade: '#5f2a34' },
  { sky: ['#ffcf9a', '#ec7c56'], wall: '#fff0d6', roof: '#7d2648', acc: '#ffd166', gnd: '#d9653f', shade: '#561c40' },
  { sky: ['#ffc1a6', '#d95d62'], wall: '#ffe9d9', roof: '#275d74', acc: '#ffc857', gnd: '#c24a54', shade: '#4a173c' },
  { sky: ['#f7b7b2', '#a94a6e'], wall: '#ffe6dc', roof: '#f3a63b', acc: '#3aa6a0', gnd: '#923e62', shade: '#3a1239', night: true },
  { sky: ['#d58f9e', '#5b3a68'], wall: '#fbd9cf', roof: '#ef7a4d', acc: '#58c1b4', gnd: '#5f3f72', shade: '#22143d', night: true },
  { sky: ['#7f8fbd', '#2f3d72'], wall: '#f2dcd2', roof: '#f0704d', acc: '#ffc95c', gnd: '#3a4a86', shade: '#141c45', night: true },
  { sky: ['#4f7fa3', '#173b5e'], wall: '#f0e2cf', roof: '#ee6a45', acc: '#ffcb57', gnd: '#245377', shade: '#0b2140', night: true },
  { sky: ['#2f7a85', '#0c3440'], wall: '#eadfc8', roof: '#f2784b', acc: '#ffd062', gnd: '#17525c', shade: '#05202b', night: true },
  { sky: ['#27466f', '#0a1a33'], wall: '#efdfca', roof: '#f0603f', acc: '#ffd36b', gnd: '#1b365c', shade: '#050f22', night: true },
];

export function tones(s: Seed): Tones {
  const m = (name: Mat, c: string, k = 1) => ({ [`${name}-t`]: mix(c, '#ffffff', 0.12), [`${name}-l`]: mix(c, s.shade, 0.16 * k), [`${name}-r`]: mix(c, s.shade, 0.42 * k) });
  const lit = s.night ? '#ffdf8a' : mix(s.shade, s.wall, 0.12);
  return {
    ...m('wall', s.wall), ...m('roof', s.roof, 0.9), ...m('acc', s.acc, 0.9), ...m('gnd', s.gnd), ...m('path', mix(s.gnd, s.wall, 0.62), 0.8),
    ...m('water', mix(s.sky[1], '#ffffff', 0.25)), ...m('white', '#ffffff', 0.8), ...m('leaf', mix('#3f9a72', s.gnd, 0.25)),
    'dark-t': mix(s.shade, '#ffffff', 0.12), 'dark-l': mix(s.shade, '#000000', 0.05), 'dark-r': mix(s.shade, '#000000', 0.22),
    'lit-t': lit, 'lit-l': lit, 'lit-r': s.night ? '#f3b95c' : mix(lit, '#000000', 0.15),
    sky0: s.sky[0], sky1: s.sky[1], orb: s.night ? '#fff0b8' : '#ffffff', ink: s.night ? '#fff6ea' : mix(s.shade, '#07131c', 0.55), night: !!s.night,
  } as Tones;
}

export const PALETTES = SEEDS.map(tones);

export function mixTones(a: Tones, b: Tones, t: number): Tones {
  const out: Record<string, string | boolean> = {};
  for (const k in a) { const v = a[k as Tone]; out[k] = typeof v === 'string' ? mix(v, b[k as Tone], t) : t > 0.5 ? b.night : a.night; }
  return out as unknown as Tones;
}

/** Inline style that hands a part's colours to CSS and to SVG scenes. `ink` is for text on the sky, so it must not replace the page's own `--ink`. */
export const cssVars = (i: number) =>
  Object.entries(PALETTES[i % PALETTES.length]).filter(([k, v]) => k !== 'ink' && typeof v === 'string').map(([k, v]) => `--${k}:${v}`).join(';');
