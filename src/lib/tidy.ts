/**
 * On a phone a diagram shrinks but its words do not, so labels can cover each other or leave the picture.
 * This keeps every label inside and slides the step numbers along their own road to a free place.
 */
type Box = { x: number; y: number; w: number; h: number };
const over = (a: Box, b: Box, gap = 3) =>
  Math.max(0, Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2) + gap) *
  Math.max(0, Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2) + gap);

export function settle(stage: HTMLElement) {
  const all = [...stage.querySelectorAll<HTMLElement>('.tag')];
  for (const t of all) { t.style.marginLeft = t.style.marginTop = ''; }
  if (!small.matches) return;
  const W = stage.clientWidth, H = stage.clientHeight, sky = stage.parentElement!, edge = (sky.clientWidth - W) / 2 - 3;
  const at = (t: HTMLElement): Box => ({ x: t.offsetLeft, y: t.offsetTop, w: t.offsetWidth, h: t.offsetHeight });
  const inside = (x: number, w: number) => Math.min(W + edge - w / 2, Math.max(w / 2 - edge, x));
  const move = (t: HTMLElement, from: Box, x: number, y: number) => { t.style.marginLeft = `${x - from.x}px`; t.style.marginTop = `${y - from.y}px`; return { ...from, x, y }; };

  const taken: Box[] = [];
  for (const t of all.filter((t) => !t.dataset.leg)) {
    const b = at(t), x = inside(b.x, b.w);
    let y = b.y;
    for (const other of taken) if (over({ ...b, x, y }, other, 0)) y = other.y + (other.h + b.h) / 2 + 2;
    taken.push(move(t, b, x, y));
  }
  for (const t of all.filter((t) => t.dataset.leg && t.offsetWidth)) {
    const b = at(t), [ax, ay, bx, by] = t.dataset.leg!.split(' ').map((v, i) => +v * (i % 2 ? H : W));
    const len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len, ny = (bx - ax) / len;
    let best = { x: b.x, y: b.y }, cost = Infinity;
    for (const side of [0, 10, -10, 18, -18, 28, -28]) for (const u of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74]) {
      const x = inside(ax + (bx - ax) * u + nx * side, b.w), y = ay + (by - ay) * u + ny * side;
      const c = taken.reduce((s, k) => s + over({ ...b, x, y }, k), 0) * 10 + Math.abs(side) + Math.abs(u - 0.5) * 40;
      if (c < cost) { cost = c; best = { x, y }; }
    }
    taken.push(move(t, b, best.x, best.y));
  }
}

const small = typeof matchMedia === 'undefined' ? { matches: false } : matchMedia('(max-width: 600px)'); // pages are also drawn at build time
let started = false;
export function tidy() {
  if (started) return;
  started = true;
  // A label also changes size when the font arrives, so labels are watched as well as pictures.
  const seen = new ResizeObserver((list) => {
    for (const s of new Set(list.map((e) => e.target.closest<HTMLElement>('.stage')!))) settle(s);
  });
  for (const e of document.querySelectorAll('.scene .stage:has(.tag), .scene .tag')) seen.observe(e);
}
