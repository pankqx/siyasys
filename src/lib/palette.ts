import type { Mat, Tone } from './iso.ts';

type Seed = { sky: [string, string]; wall: string; roof: string; acc: string; gnd: string; shade: string; night: boolean };
export type Tones = Record<Tone, string> & { sky0: string; sky1: string; orb: string; ink: string; night: boolean };

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function mix(a: string, b: string, t: number): string {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/** Roof and second colour of each part's buildings. They stay warm, so they stand out from the calm background. */
const HOUSES: [string, string][] = [
  ['#dd5138', '#2f8f8b'], ['#1f7a80', '#ee6a43'], ['#e8643c', '#f2b632'], ['#f0693e', '#ffc93c'], ['#2458a6', '#ff8a5b'], ['#c8433c', '#ffd25e'],
  ['#c2502b', '#267f7a'], ['#8c2f39', '#f2b13c'], ['#a8325a', '#ffd166'], ['#275d74', '#ffc857'], ['#3b6e4f', '#ffb84d'], ['#ef9a34', '#3aa6a0'], ['#ef7a4d', '#58c1b4'],
  ['#d9532f', '#ffc95c'], ['#ee6a45', '#ffcb57'], ['#b0413e', '#f6b94a'], ['#f0603f', '#ffd36b'],
];

/** The two looks of SIYASYS: soft mint by day and deep blue by night. Each drifts gently from the first part to the last. */
type Look = { sky: [string, string][]; gnd: [string, string]; wall: string; shade: string; night: boolean };
const MINT: Look = {
  sky: [['#def5ea', '#b6e6d1'], ['#d3f2ec', '#a3ddd0'], ['#dbf3e0', '#addfc1'], ['#cbeee6', '#90d2c4']],
  gnd: ['#84cbae', '#5fb3a4'], wall: '#fff8ea', shade: '#1d5560', night: false,
};
const NIGHT: Look = {
  sky: [['#28507f', '#143058'], ['#1f4a77', '#112c55'], ['#30457f', '#1a2a5c'], ['#233f73', '#132750']],
  gnd: ['#315c91', '#284a80'], wall: '#f3e4d0', shade: '#0a1838', night: true,
};
const between = (list: string[], t: number) => { const at = t * (list.length - 1), i = Math.min(list.length - 2, Math.floor(at)); return mix(list[i], list[i + 1], at - i); };
const seeds = (k: Look): Seed[] => HOUSES.map(([roof, acc], i) => {
  const t = i / (HOUSES.length - 1);
  return { sky: [between(k.sky.map((x) => x[0]), t), between(k.sky.map((x) => x[1]), t)], wall: k.wall, roof: k.night && i % 5 === 4 ? mix(roof, '#ffffff', 0.18) : roof, acc, gnd: between(k.gnd, t), shade: k.shade, night: k.night };
});

export function tones(s: Seed): Tones {
  const m = (name: Mat, c: string, k = 1) => ({ [`${name}-t`]: mix(c, '#ffffff', 0.12), [`${name}-l`]: mix(c, s.shade, 0.16 * k), [`${name}-r`]: mix(c, s.shade, 0.42 * k) });
  const lit = s.night ? '#ffdf8a' : mix(s.shade, s.wall, 0.12);
  return {
    ...m('wall', s.wall), ...m('roof', s.roof, 0.9), ...m('acc', s.acc, 0.9), ...m('gnd', s.gnd), ...m('path', mix(s.gnd, s.wall, s.night ? 0.42 : 0.62), 0.8),
    ...m('water', mix(s.sky[1], '#ffffff', 0.25)), ...m('white', '#ffffff', 0.8), ...m('leaf', mix('#3f9a72', s.gnd, 0.25)),
    'dark-t': mix(s.shade, '#ffffff', 0.12), 'dark-l': mix(s.shade, '#000000', 0.05), 'dark-r': mix(s.shade, '#000000', 0.22),
    'lit-t': lit, 'lit-l': lit, 'lit-r': s.night ? '#f3b95c' : mix(lit, '#000000', 0.15),
    sky0: s.sky[0], sky1: s.sky[1], orb: s.night ? '#ffe9a3' : '#ff8a5c', ink: s.night ? '#f2f6ff' : '#12333a', night: s.night,
  } as Tones;
}

const LOOKS = { light: seeds(MINT).map(tones), dark: seeds(NIGHT).map(tones) };
const wrap = (i: number) => i % HOUSES.length;
/** For canvases, which need real colours: the tones of a part in the look that is on now. Ask again after a `siyasys:theme` event. */
export const tonesNow = (i: number): Tones => LOOKS[document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'][wrap(i)];

const names = Object.keys(LOOKS.light[0]).filter((k) => k !== 'night') as (Tone | 'sky0' | 'sky1' | 'orb' | 'ink')[];
/** For markup: the same names, but each value is a CSS variable that follows the day and night switch. */
export const PALETTES = HOUSES.map((_, i) => Object.fromEntries(names.map((k) => [k, `var(--p${i}-${k})`])) as Omit<Tones, 'night'>);

/** The stylesheet that gives those variables their two values. Served by pages/colours.css.ts. */
export const colourSheet = () => (['light', 'dark'] as const).map((look) =>
  `:root${look === 'dark' ? "[data-theme='dark']" : ''}{${LOOKS[look].map((t, i) => names.map((k) => `--p${i}-${k}:${t[k]}`).join(';')).join(';')}}`).join('\n');

export function mixTones(a: Tones, b: Tones, t: number): Tones {
  const out: Record<string, string | boolean> = {};
  for (const k in a) { const v = a[k as Tone]; out[k] = typeof v === 'string' ? mix(v, b[k as Tone], t) : t > 0.5 ? b.night : a.night; }
  return out as unknown as Tones;
}

/** Inline style that hands a part's colours to CSS and to SVG scenes. `ink` is for text on the sky, so it must not replace the page's own `--ink`. */
export const cssVars = (i: number) =>
  Object.entries(PALETTES[wrap(i)]).filter(([k]) => k !== 'ink').map(([k, v]) => `--${k}:${v}`).join(';');
