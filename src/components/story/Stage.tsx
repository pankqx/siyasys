import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Picture, View } from '../../lib/shots.ts';
import { settle } from '../../lib/tidy.ts';

const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const T = 1.5;

/** Names stay with their buildings. Meters and cards move a little if they would cover a name or each other. */
function arrange(stage: HTMLElement) {
  for (const e of stage.querySelectorAll<HTMLElement>('.meter')) e.style.marginLeft = e.style.marginTop = '';
  settle(stage);
  const W = stage.clientWidth, H = stage.clientHeight, o = stage.getBoundingClientRect();
  type Rect = { l: number; t: number; r: number; b: number };
  const rect = (e: HTMLElement): Rect => { const r = e.getBoundingClientRect(); return { l: r.left - o.left, t: r.top - o.top, r: r.right - o.left, b: r.bottom - o.top }; };
  const over = (a: Rect, b: Rect) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l) + 3) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t) + 3);
  const shift = (e: HTMLElement, dx: number, dy: number) => { e.style.marginLeft = `${(parseFloat(e.style.marginLeft) || 0) + dx}px`; e.style.marginTop = `${(parseFloat(e.style.marginTop) || 0) + dy}px`; };
  const taken: Rect[] = [];
  const all = (q: string) => [...stage.querySelectorAll<HTMLElement>(q)].filter((e) => e.offsetWidth);
  for (const e of all('.tag:not(.edge)')) { const r = rect(e), dx = Math.max(4 - r.l, 0) + Math.min(W - 4 - r.r, 0); if (dx) shift(e, dx, 0); taken.push(rect(e)); }
  const near = [0, -12, 12, -24, 24, -38, 38, -54, 54, -72, 72, -92, 92];
  for (const e of [...all('.meter'), ...all('.edge')]) {
    const r = rect(e); let best = [0, 0], cost = Infinity;
    for (const dy of near) for (const dx of near) {
      const n = { l: r.l + dx, r: r.r + dx, t: r.t + dy, b: r.b + dy };
      if (n.l < 3 || n.r > W - 3 || n.t < 3 || n.b > H - 3) continue;
      const c = taken.reduce((a, k) => a + over(n, k), 0) * 20 + Math.hypot(dx, dy);
      if (c < cost) { cost = c; best = [dx, dy]; }
    }
    if (best[0] || best[1]) shift(e, best[0], best[1]);
    taken.push(rect(e));
  }
}

/** One picture of a story. When the picture changes, the camera travels, new buildings rise, and the others stay where they are. */
export default function Stage({ pic, view, alt, still = false, pick, chosen }: { pic: Picture; view: View; alt: string; still?: boolean; pick?: (id: string) => void; chosen?: Record<string, 'right' | 'wrong'> }) {
  const [cam, setCam] = useState(view), [moving, setMoving] = useState(false), at = useRef(view), before = useRef<Set<string> | null>(null);
  const stage = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null);
  const known = before.current;
  useEffect(() => { before.current = new Set(pic.buildings.map((b) => b.node.id)); }, [pic]);
  useEffect(() => {
    const from = at.current;
    if (from.every((v, i) => Math.abs(v - view[i]) < 0.5)) return;
    if (calm()) { at.current = view; setCam(view); return; }
    let frame = 0, start = 0;
    setMoving(true);
    const go = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / 620), e = 1 - (1 - t) ** 3;
      at.current = view.map((v, i) => from[i] + (v - from[i]) * e) as View; setCam(at.current);
      if (t < 1) frame = requestAnimationFrame(go); else setMoving(false);
    };
    frame = requestAnimationFrame(go);
    return () => { cancelAnimationFrame(frame); setMoving(false); };
  }, [view]);
  useLayoutEffect(() => { if (!moving && stage.current) arrange(stage.current); }, [pic, moving, cam]);
  useEffect(() => { const o = new ResizeObserver(() => stage.current && arrange(stage.current)); o.observe(stage.current!); document.fonts?.ready.then(() => stage.current && arrange(stage.current)); return () => o.disconnect(); }, []);
  useEffect(() => { if (still) svg.current?.pauseAnimations?.(); else svg.current?.unpauseAnimations?.(); }, [still, pic]);

  const cycle = Math.max(pic.steps, 1) * T, k = (v: number) => Math.min(1, Math.max(0, v)).toFixed(4);
  const body = useMemo(() => <>
    {pic.roads.map((f, i) => <g key={`r${i}`}>{f.map((p) => <path d={p.d} fill={`var(--${p.t})`} />)}</g>)}
    <g class="orbs">{pic.orbs.map((o) => {
      if (o.op === '~') {
        const dur = Math.max(1.2, o.len / (o.heavy ? 120 : 80)), n = Math.max(2, Math.round(o.len / (o.heavy ? 26 : 62)));
        return Array.from({ length: n }, (_, i) => <circle key={`${o.d}${n}-${i}`} class="orb" r={o.heavy ? 5.5 : 5}><animateMotion dur={`${dur.toFixed(2)}s`} begin={`${(-(i * dur) / n).toFixed(2)}s`} repeatCount="indefinite" {...{ path: o.d }} /></circle>);
      }
      const a = o.step / pic.steps, b = (o.step + 0.86) / pic.steps;
      return (
        <g key={`${o.d}${o.step}/${pic.steps}`} opacity="0">
          <circle class="orb-halo" r="13" /><circle class="orb" r="7" />
          <animateMotion dur={`${cycle}s`} repeatCount="indefinite" calcMode="linear" keyPoints="0;0;1;1" keyTimes={`0;${k(a)};${k(b)};1`} {...{ path: o.d }} />
          <animate attributeName="opacity" dur={`${cycle}s`} repeatCount="indefinite" calcMode="discrete" values="0;1;0" keyTimes={`0;${k(a || 0.0001)};${k(b + 0.012)}`} />
        </g>
      );
    })}</g>
    {pic.notes.map((l) => l.road - l.y > 20 && <path key={`n${l.x},${l.y}`} class="stem" d={`M${l.x} ${l.y}V${l.road}`} />)}
    {pic.crosses.map(([x, y]) => <path key={`x${x},${y}`} d={`M${x - 13} ${y - 13}l26 26m0 -26l-26 26`} stroke="#b3321f" stroke-width="8" stroke-linecap="round" />)}
    {pic.buildings.map(({ node, faces }) => (
      <g key={node.id} class={`house ${known && !known.has(node.id) ? 'in' : ''} ${node.state ?? ''} ${pick ? 'can' : ''}`} onClick={pick && (() => pick(node.id))}>
        {faces.map((p) => <path d={p.d} fill={node.state === 'hot' && p.t.startsWith('wall') ? (p.t.endsWith('r') ? '#c23a26' : '#ef6a4c') : `var(--${p.t})`} />)}
      </g>
    ))}
  </>, [pic, pick]);

  const [vx, vy, vw, vh] = cam, pct = (v: number, o: number, s: number) => `${(((v - o) / s) * 100).toFixed(2)}%`;
  const who = (label: string) => pic.buildings.find((b) => b.node.label === label && chosen?.[b.node.id])?.node.id;
  return (
    <div class="sky">
      <div class={`stage ${moving ? 'moving' : ''}`} ref={stage}>
        <svg ref={svg} viewBox={cam.map((v) => v.toFixed(1)).join(' ')} role="img" aria-label={alt}>{body}</svg>
        {pic.labels.map((l) => <span key={`l${l.x},${l.y}`} class={`tag ${l.state ?? ''} ${chosen?.[who(l.text) ?? ''] ?? ''}`} style={`left:${pct(l.x, vx, vw)};top:${pct(l.y, vy, vh)}`}>{l.text}</span>)}
        {pic.meters.map((m) => <span key={`m${m.id}`} class={`meter ${m.busy >= 100 ? 'over' : m.busy >= 75 ? 'near' : ''}`} style={`left:${pct(m.x, vx, vw)};top:${pct(m.y, vy, vh)}`}><i style={`width:${Math.min(100, m.busy)}%`} /><b>{m.busy}%</b><span class="sr"> busy: {pic.names[m.id]}</span></span>)}
        {pic.notes.map((l) => (
          <span key={`e${l.x},${l.y}`} class={`tag edge ${l.left ? 'down-left' : ''}`} aria-hidden="true" style={`left:${pct(l.x, vx, vw)};--card:${pct(l.y, vy, vh)};--road:${pct(l.road, vy, vh)}`} data-leg={l.leg.flatMap(([x, y]) => [((x - vx) / vw).toFixed(4), ((y - vy) / vh).toFixed(4)]).join(' ')}>
            {l.lines.map((n) => (n.step ? <span class="num"><b>{n.step}</b><span>{n.text}</span></span> : <span class="plain">{n.text}</span>))}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The words beside the roads as a list. Phones show it below the picture, and screen readers read it everywhere. */
export function Steps({ pic }: { pic: Picture }) {
  const all = pic.notes.flatMap((x) => x.lines).sort((a, b) => (a.step ?? 99) - (b.step ?? 99));
  return all.length ? <ol class="steps">{all.map((s) => (s.step ? <li value={s.step}>{s.text}</li> : <li class="plain">{s.from} to {s.to}: {s.text}</li>))}</ol> : null;
}

/** A figure that runs from its old value to the new one. */
export function Count({ v }: { v: string }) {
  const [shown, set] = useState(v), last = useRef(v);
  useEffect(() => {
    const cut = (s: string) => { const m = s.match(/^([^\d]*)([\d,]+(?:\.\d+)?)(.*)$/); return m ? { a: m[1], n: +m[2].replaceAll(',', ''), z: m[3], dp: (m[2].split('.')[1] ?? '').length } : null; };
    const from = cut(last.current), to = cut(v); last.current = v;
    if (!from || !to || from.a !== to.a || from.z !== to.z || from.n === to.n || calm()) { set(v); return; }
    let frame = 0, start = 0;
    const go = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / 700), n = from.n + (to.n - from.n) * (1 - (1 - t) ** 3);
      set(t < 1 ? `${to.a}${n.toLocaleString('en', { minimumFractionDigits: to.dp, maximumFractionDigits: to.dp })}${to.z}` : v);
      if (t < 1) frame = requestAnimationFrame(go);
    };
    frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [v]);
  return <b aria-label={v}>{shown}</b>;
}
export const Figures = ({ figs }: { figs?: [string, string, ('bad' | 'good')?][] }) => (figs?.length ? <div class="figs">{figs.map(([v, l, mood], i) => <div key={i} class={mood ?? ''}><Count v={v} /><span>{l}</span></div>)}</div> : null);
