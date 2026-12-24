/** The opening story: one world that grows from 1 user to 1 billion as the page scrolls. */
import { along, building, fill, fit, makeRoad, P, type Building, type Road } from './painter.ts';
import { mixTones, tonesNow, type Tones } from './palette.ts';
import { KINDS, type Kind } from './iso.ts';

const SKIES = [0, 3, 5, 8, 11, 15];
type B = [string, Kind, number, number, number];
const CORE: B[] = [
  ['you', 'person', 0, 0, 0], ['s1', 'server', 6, 0, 0], ['t1', 'tree', 6, -1.5, 0], ['t2', 'tree', 0.2, 1.4, 0],
  ['crowd', 'crowd', 0, 3, 1], ['db', 'db', 12, 0, 1], ['t3', 'tree', 12, -1.4, 1],
  ['gate', 'gate', 3, 0, 2], ['s2', 'server', 6, -3, 2], ['s3', 'server', 6, 3, 2],
  ['cache', 'cache', 9, 0, 3], ['cdn', 'cdn', 0, -3, 3], ['r1', 'replica', 12, -3, 3], ['r2', 'replica', 12, 3, 3], ['t4', 'tree', 9, 1.6, 3],
  ['q', 'queue', 9, 6, 4], ['w1', 'worker', 12, 6, 4], ['big1', 'big', 6, 6, 4], ['big2', 'big', 6, -6, 4], ['store', 'store', 12, -6, 4], ['d2', 'db', 15, 0, 4], ['d3', 'db', 15, 3, 4], ['clk', 'clock', 9, -6, 4], ['svc', 'service', 3, -6, 4], ['svc2', 'service', 3, 6, 4],
];
type R = [[number, number][], number];
const ROADS: R[] = [
  [[[0, 0], [6, 0]], 0], [[[6, 0], [12, 0]], 1], [[[0, 3], [3, 3], [3, 0]], 1],
  [[[3, 0], [3, -3], [6, -3]], 2], [[[3, 0], [3, 3], [6, 3]], 2], [[[6, -3], [9, -3], [9, 0]], 2], [[[6, 3], [9, 3], [9, 0]], 2],
  [[[0, -3], [0, 0]], 3], [[[12, 0], [12, -3]], 3], [[[12, 0], [12, 3]], 3],
  [[[3, 3], [3, 6], [6, 6]], 4], [[[3, -3], [3, -6], [6, -6]], 4], [[[6, 6], [9, 6]], 4], [[[9, 6], [12, 6]], 4], [[[12, 6], [12, 3]], 4], [[[6, -6], [9, -6], [12, -6]], 4], [[[12, -6], [12, -3]], 4], [[[12, 0], [15, 0]], 4], [[[12, 3], [15, 3]], 4],
];
const OFFSETS: [number, number][] = [[-19, 0], [0, -17], [19, 0], [19, -17]];

/** Tall and narrow: the city stands above the words. Otherwise they stand side by side. index.astro uses the same query. */
const STACKED = '(max-width: 860px) and (max-aspect-ratio: 6/5)';

export function hero(cv: HTMLCanvasElement, track: HTMLElement, onStage: (p: number) => void) {
  const c = cv.getContext('2d')!;
  const world: Building[] = CORE.map((b) => building(...b));
  const roads: Road[] = ROADS.map(([p, s]) => makeRoad(p, s));
  for (const [ox, oy] of OFFSETS) {
    for (const [id, k, x, y] of CORE) if (k !== 'tree') world.push(building(id + ox + oy, k, x + ox, y + oy, 5));
    for (const [p] of ROADS) roads.push(makeRoad(p.map(([x, y]) => [x + ox, y + oy]), 5));
  }
  for (const pts of [[[-4, 0], [0, 0]], [[15, 0], [19, 0]], [[6, -11], [6, -6]]] as [number, number][][]) roads.push(makeRoad(pts, 5));
  world.sort((a, b) => a.order - b.order);
  const box = [0, 1, 2, 3, 4, 5].map((s) => {
    let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
    for (const b of world) if (b.stage <= Math.min(s, 4)) {
      for (const [px, py] of [P(b.x + 0.8, b.y - 0.8), P(b.x - 0.8, b.y + 0.8), P(b.x + 0.8, b.y + 0.8, -0.3), P(b.x, b.y, KINDS[b.kind])]) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
    }
    const [w, h] = [x1 - x0, y1 - y0], z = s === 5 ? 1.75 : 1;
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: w * z, h: h * z };
  });
  const under = document.createElement('canvas'), over = document.createElement('canvas');
  const stars = Array.from({ length: 90 }, (_, i) => [(i * 0.6180339) % 1, ((i * i * 0.137) % 1) * 0.6, 0.6 + (i % 5) * 0.28]);
  const clouds = Array.from({ length: 7 }, (_, i) => ({ x: (i * 0.37) % 1, y: 0.1 + ((i * 0.29) % 0.75), s: 0.6 + (i % 3) * 0.35, v: 0.004 + (i % 4) * 0.0022 }));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stacked = matchMedia(STACKED);
  let painted = '', tones: Tones = tonesNow(0), visible = true, raf = 0;

  // Panel 0 is the title and panel 1 is stage 0, so panel k tells the story of stage k - 1.
  // The world has finished growing into a stage when that stage's words reach the middle of the screen.
  const panels = [...track.querySelectorAll<HTMLElement>('.panel > div')];
  /** Where the words rest on a phone, below the city. */
  const REST = 0.55;
  /** Where the title starts, measured from the top of the picture. The first city must fit above it. */
  const titleTop = () => panels[0].getBoundingClientRect().top - track.getBoundingClientRect().top;
  function progress() {
    if (stacked.matches) {
      // The words stop below the city, then fade as the next ones push them up into it.
      const rest = innerHeight * REST, tops = panels.map((e) => e.parentElement!.getBoundingClientRect().top);
      panels.forEach((e, i) => { e.style.opacity = i && i === panels.length - 1 ? '1' : String(Math.min(1, Math.max(0, 1 + (e.getBoundingClientRect().top - (i ? rest : Math.min(innerHeight * 0.4, titleTop()))) / 70))); });
      let k = 0;
      while (k < tops.length - 1 && tops[k + 1] <= rest) k++;
      const t = k < tops.length - 1 ? Math.max(0, (rest - tops[k]) / (tops[k + 1] - tops[k])) : 0;
      return Math.min(5, Math.max(0, k - 1 + t));
    }
    for (const e of panels) e.style.opacity = '';
    const mid = innerHeight * 0.62, at = panels.map((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; });
    let k = 0;
    while (k < at.length - 1 && at[k + 1] <= mid) k++;
    const t = k < at.length - 1 ? Math.max(0, (mid - at[k]) / (at[k + 1] - at[k])) : 0;
    return Math.min(5, Math.max(0, k - 1 + t));
  }

  const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)) - 1; return 1 + 2.2 * k * k * k + 1.2 * k * k; };
  const born = (stage: number, p: number, i: number) => (stage === 0 ? 1 : (p - stage + 0.8 - (i % 7) * 0.045) / 0.42);

  function camera(p: number, w: number, h: number) {
    const s = Math.min(4, Math.floor(p)), t = p - s, k = t * t * (3 - 2 * t), a = box[s], b = box[s + 1] ?? box[s];
    const l = (m: number, n: number) => m + (n - m) * k;
    const wide = !stacked.matches;
    const area = wide ? { x: w * 0.42, y: h * 0.12, w: w * 0.54, h: h * (h < 500 ? 0.7 : 0.8) } : { x: w * 0.05, y: p < 0.02 ? 24 : 122, w: w * 0.9, h: p < 0.02 ? Math.min(h * 0.33, titleTop() - 34) : h * 0.52 - 122 };
    const zoom = Math.min(area.w / l(a.w, b.w), area.h / l(a.h, b.h), wide ? 1.9 : 1.15);
    return { zoom, x: area.x + area.w / 2 - l(a.x, b.x) * zoom, y: area.y + area.h / 2 - l(a.y, b.y) * zoom };
  }

  function layers(p: number, w: number, h: number, k: number) {
    const key = `${document.documentElement.dataset.theme}|${p.toFixed(3)}|${w}|${h}|${k}`;
    if (key === painted) return;
    painted = key;
    const s = Math.min(4, Math.floor(p));
    tones = mixTones(tonesNow(SKIES[s]), tonesNow(SKIES[s + 1]), p - s);
    const cam = camera(p, w, h);
    for (const cvs of [under, over]) { cvs.width = w * k; cvs.height = h * k; }
    const set = (x: CanvasRenderingContext2D) => { x.setTransform(cam.zoom * k, 0, 0, cam.zoom * k, cam.x * k, cam.y * k); x.lineWidth = 0.6; x.lineJoin = 'round'; };
    const u = under.getContext('2d')!, o = over.getContext('2d')!;
    set(u); set(o);
    roads.forEach((r, i) => { const a = born(r.stage, p, i); if (a <= 0) return; u.save(); u.globalAlpha = Math.min(1, a * 1.4); u.translate(0, (1 - Math.min(1, ease(a))) * 50); fill(u, r.face, tones); u.restore(); });
    world.forEach((b, i) => {
      const a = born(b.stage, p, i); if (a <= 0) return;
      o.save(); o.globalAlpha = Math.min(1, a * 1.6);
      if (a < 1) { const [bx, by] = P(b.x, b.y), e = Math.max(0.01, ease(a)); o.translate(0, (1 - e) * 70); fill(o, b.base, tones); o.translate(bx, by); o.scale(1, e); o.translate(-bx, -by); fill(o, b.body, tones); }
      else { fill(o, b.base, tones); fill(o, b.body, tones); }
      o.restore();
    });
  }

  function sky(w: number, h: number, p: number, t: number) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, tones.sky0); g.addColorStop(1, tones.sky1);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (tones.night) { c.fillStyle = '#fff6da'; for (const [x, y, r] of stars) { c.globalAlpha = (0.45 + 0.4 * Math.sin(t / 900 + x * 40)); c.beginPath(); c.arc(x * w, y * h, r, 0, 7); c.fill(); } }
    const R = Math.min(w, h) * 0.3, sx = w * (!stacked.matches ? 0.86 - p * 0.075 : 0.75 - p * 0.08), sy = h * (0.36 - Math.sin((p / 5) * Math.PI) * 0.16);
    const disc = (r: number, a: number) => { c.globalAlpha = a; c.beginPath(); c.arc(sx, sy, r, 0, 7); c.fill(); };
    if (tones.night) { c.fillStyle = '#a9c8ff'; disc(R, 0.09); disc(R * 0.74, 0.1); c.fillStyle = '#fff3cf'; disc(R * 0.46, 0.92); c.fillStyle = '#e6d3a4'; for (const [dx, dy, r] of [[-0.16, -0.1, 0.09], [0.14, 0.12, 0.12], [0.06, -0.24, 0.05]]) { c.globalAlpha = 0.5; c.beginPath(); c.arc(sx + dx * R, sy + dy * R, r * R, 0, 7); c.fill(); } }
    else { c.fillStyle = '#ffffff'; disc(R, 0.5); disc(R * 0.74, 0.55); }
    c.fillStyle = tones.night ? '#8fb4ee' : '#ffffff';
    for (const q of clouds) {
      const x = ((q.x + t * 0.000001 * q.v * 1000) % 1.4 - 0.2) * w, y = q.y * h, s = q.s * Math.min(110, w * 0.12);
      c.globalAlpha = tones.night ? 0.1 : 0.55; c.beginPath();
      c.roundRect(x - s, y, s * 2, s * 0.34, s * 0.17); c.roundRect(x - s * 0.5, y - s * 0.22, s * 1.7, s * 0.34, s * 0.17); c.fill();
    }
    c.globalAlpha = 1;
  }

  function frame(t: number) {
    const { w, h, k } = fit(cv);
    const p = progress();
    onStage(p);
    layers(p, w, h, k);
    c.setTransform(k, 0, 0, k, 0, 0);
    sky(w, h, p, still ? 0 : t);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(under, 0, 0);
    const cam = camera(p, w, h);
    c.setTransform(cam.zoom * k, 0, 0, cam.zoom * k, cam.x * k, cam.y * k);
    if (!still) {
      c.fillStyle = tones.orb;
      const rad = Math.max(4.6, 1.8 / cam.zoom);
      roads.forEach((q, i) => {
        if (born(q.stage, p, i) < 1) return;
        const many = Math.min(7, 1 + Math.floor((p - q.stage) * 1.1) + Math.floor(q.len / 260));
        for (let j = 0; j < many; j++) {
          const back = j % 3 === 2, u = ((t / 1000) * (92 / q.len) + j / many + i * 0.31) % 1;
          const [x, y] = along(q, back ? 1 - u : u);
          c.globalAlpha = 0.35; c.beginPath(); c.arc(x, y, rad * 1.9, 0, 7); c.fill();
          c.globalAlpha = 1; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill();
        }
      });
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(over, 0, 0);
    raf = visible && !still ? requestAnimationFrame(frame) : 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(cv);
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  addEventListener('siyasys:theme', kick);
  kick();
}
