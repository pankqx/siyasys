import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { overload, big, type Load } from '../../lib/models.ts';
import { along, building, fill, fit, makeRoad, P, type Building, type Road } from '../../lib/painter.ts';
import { tonesNow } from '../../lib/palette.ts';
import { Range, Stat } from './ui.tsx';

const ROWS: Record<number, number[]> = { 1: [0], 2: [-1.1, 1.1], 3: [-2.2, 0, 2.2], 4: [-3.3, -1.1, 1.1, 3.3], 5: [-4.4, -2.2, 0, 2.2, 4.4], 6: [-5.5, -3.3, -1.1, 1.1, 3.3, 5.5] };
type Orb = { road: Road[]; leg: number; t: number; fate: number; fall: number; hue: boolean };

function layout(s: Load) {
  const b: Building[] = [building('crowd', 'crowd', 0, 0)], paths: Road[][] = [], roads: Road[] = [];
  const add = (pts: [number, number][]) => { const r = makeRoad(pts); roads.push(r); return r; };
  const ys = ROWS[s.servers], gate = s.servers > 1;
  if (gate) b.push(building('gate', 'gate', 2.6, 0));
  const mid = 7.6, db = s.cache ? 10.2 : 8.6;
  const into = gate ? add([[0, 0], [2.6, 0]]) : null;
  if (s.cache) b.push(building('cache', 'cache', mid, 0));
  b.push(building('db', 'db', db, 0));
  const reps = [[], [-2.2], [-2.2, 2.2], [-2.2, 2.2, -4.4]][s.replicas];
  const last = s.cache ? add([[mid, 0], [db, 0]]) : null;
  const toRep = reps.map((y, i) => { b.push(building('rep' + i, 'replica', db, y)); return add([[db, 0], [db, y]]); });
  ys.forEach((y, i) => {
    b.push(building('s' + i, 'server', 5, y));
    const a = gate ? add(y ? [[2.6, 0], [2.6, y], [5, y]] : [[2.6, 0], [5, 0]]) : add([[0, 0], [5, 0]]);
    const end = s.cache ? mid : db, out = add(y ? [[5, y], [end, y], [end, 0]] : [[5, 0], [end, 0]]);
    paths.push([...(into ? [into] : []), a, out, ...(last ? [last] : []), ...(toRep.length ? [toRep[i % toRep.length]] : [])]);
  });
  let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
  for (const k of b) for (const [px, py] of [P(k.x + 0.9, k.y - 0.9), P(k.x - 0.9, k.y + 0.9), P(k.x + 0.9, k.y + 0.9, -1.1), P(k.x, k.y, 2.7)]) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
  return { b: b.sort((p, q) => p.order - q.order), roads, paths, view: [x0, y0, x1 - x0, y1 - y0], serverLeg: into ? 1 : 0 };
}

const NAME: Record<string, string> = { crowd: 'Visitors', gate: 'Load balancer', cache: 'Cache', db: 'Database' };
const START: Load = { rps: 600, servers: 1, dead: 0, cache: false, replicas: 0, dbDead: false };

export default function Overload({ compact = false }: { compact?: boolean }) {
  const [s, set] = useState<Load>(START);
  const [log, setLog] = useState(Math.log10(START.rps));
  const r = overload(s);
  const cv = useRef<HTMLCanvasElement>(null);
  const live = useRef({ s, r }); live.current = { s, r };
  const [tags, setTags] = useState<{ id: string; x: number; y: number }[]>([]);
  const key = `${s.servers}${s.cache}${s.replicas}`;
  const world = useRef<ReturnType<typeof layout> | null>(null);
  const up = (p: Partial<Load>) => set((o) => { const n = { ...o, ...p }; n.dead = Math.min(n.dead, n.servers); return n; });

  useEffect(() => {
    const el = cv.current!, c = el.getContext('2d')!, L = (world.current = layout(s));
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0, before = 0, debt = 0, on = true, orbs: Orb[] = [], cam = { z: 1, x: 0, y: 0 }, size = '';
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - before) / 1000 || 0.016); before = now;
      const T = tonesNow(3), { s, r } = live.current, { w, h, k } = fit(el);
      const [vx, vy, vw, vh] = L.view, z = Math.min((w - 24) / vw, (h - 24) / vh, 1.5);
      cam = { z, x: w / 2 - (vx + vw / 2) * z, y: h / 2 - (vy + vh / 2) * z };
      if (size !== `${w}|${h}`) { size = `${w}|${h}`; setTags(L.b.map((b) => { const [x, y] = P(b.x + 0.8, b.y + 0.8, -0.32); return { id: b.id, x: x * z + cam.x, y: y * z + cam.y + 11 }; })); }
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, T.sky0); g.addColorStop(1, T.sky1);
      c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.setTransform(z * k, 0, 0, z * k, cam.x * k, cam.y * k); c.lineWidth = 0.6; c.lineJoin = 'round';
      for (const q of L.roads) fill(c, q.face, T);
      // The number of balls grows with the logarithm of traffic: 200,000 real ones would not fit.
      debt += dt * (1.5 + Math.pow(Math.log10(Math.max(s.rps, 10)), 2) * 1.35);
      const alive = L.paths.map((_, i) => i).filter((i) => i < s.servers - s.dead);
      while (debt > 1) {
        debt--;
        const i = alive.length ? alive[Math.floor(Math.random() * alive.length)] : Math.floor(Math.random() * L.paths.length);
        const full = L.paths[i], lost = Math.random() < r.errors, atApp = lost && (!alive.length || Math.random() < (1 - Math.min(1, 1 / r.app)) / Math.max(r.errors, 1e-6));
        const hit = s.cache && Math.random() < 0.8;
        const dbLeg = L.serverLeg + (s.cache ? 2 : 1);
        const stop = atApp ? L.serverLeg : lost ? dbLeg : hit ? L.serverLeg + 1 : s.replicas && Math.random() < 0.9 ? full.length - 1 : dbLeg;
        orbs.push({ road: full, leg: 0, t: 0, fate: lost ? stop : stop + 100, fall: 0, hue: lost });
      }
      if (orbs.length > 420) orbs = orbs.slice(-420);
      orbs = orbs.filter((o) => {
        const end = o.fate % 100;
        if (o.fall > 0) { o.fall += dt * 1.5; if (o.fall > 1) return false; }
        else {
          o.t += (dt * 150) / o.road[o.leg].len;
          if (o.t >= 1) { if (o.leg >= end) { if (o.fate >= 100) return false; o.t = 0.9; o.fall = 0.01; } else { o.leg++; o.t = 0; } }
        }
        const [x, y] = along(o.road[o.leg], o.fall ? 0.86 : o.t);
        const drop = o.fall * o.fall * 150, side = o.fall * 26 * (o.leg % 2 ? 1 : -1);
        c.globalAlpha = o.fall ? 1 - o.fall : 1; c.fillStyle = o.fall ? (T.night ? '#ff6a4d' : '#d23a22') : T.orb;
        c.beginPath(); c.arc(x + side, y + drop, 5.4, 0, 7); c.fill();
        return true;
      });
      c.globalAlpha = 1;
      for (const b of L.b) {
        const n = b.id.startsWith('s') ? +b.id.slice(1) : -1, dead = (n >= 0 && n >= s.servers - s.dead) || (b.id === 'db' && s.dbDead);
        const u = n >= 0 ? r.app : b.id === 'db' ? r.primary : b.id.startsWith('rep') ? r.replica : 0;
        c.save();
        if (!dead && u > 1 && !still) c.translate(Math.sin(now / 28 + b.x) * 1.4, 0);
        fill(c, b.base, T); fill(c, b.body, T, dead ? 0 : Math.max(0, Math.min(1, (u - 0.55) / 0.45)), dead); c.restore();
      }
      raf = on && !still ? requestAnimationFrame(frame) : 0;
    };
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) raf = requestAnimationFrame(frame); });
    io.observe(el);
    const again = () => { if (!raf) raf = requestAnimationFrame(frame); };
    addEventListener('resize', again); addEventListener('siyasys:theme', again); el.addEventListener('redraw', again); again();
    return () => { on = false; cancelAnimationFrame(raf); io.disconnect(); removeEventListener('resize', again); removeEventListener('siyasys:theme', again); el.removeEventListener('redraw', again); };
  }, [key]);
  useEffect(() => { cv.current?.dispatchEvent(new Event('redraw')); }, [s]);

  const [say, mood] = useMemo<[string, string]>(() => {
    if (s.dead >= s.servers) return ['Every server is down. Nobody gets an answer. Bring one back.', 'bad'];
    if (s.dbDead) return s.replicas || s.cache ? ['The main database is down. Some reads still work from copies, but nobody can save anything.', 'bad'] : ['The only database is down, so almost every request fails. This is called a single point of failure.', 'bad'];
    if (r.errors > 0.005) return r.worst === 'app' ? [`Each server can handle 1,000 requests a second, and they are being asked for ${big(s.rps / (s.servers - s.dead))}. Requests are falling off. Add servers.`, 'bad']
      : r.worst === 'db' ? [s.cache || s.replicas ? 'The main database cannot take this many writes. Copies do not help with writes. The next step would be splitting the data, which is called sharding.' : 'Your servers are fine, but they all lean on one database and it is overwhelmed. Add a cache or read copies.', 'bad']
      : ['Your read copies are full. Add a cache so that most questions never reach them.', 'bad'];
    if (r.peak > 0.8) return ['It works, but one part is above 80% busy. Waiting times climb quickly from here, and one failure would tip it over.', ''];
    return [s.servers > 1 && s.dead ? 'You lost a server and nobody noticed. That is what spare capacity buys you.' : 'Healthy. Everyone gets a quick answer. Now send more traffic.', 'good'];
  }, [s]);
  const label = (id: string) => (id.startsWith('rep') ? 'Read copy' : id.startsWith('s') ? 'Server' : NAME[id]);
  const use = (id: string) => (id.startsWith('rep') ? r.replica : id.startsWith('s') ? (+id.slice(1) >= s.servers - s.dead ? NaN : r.app) : id === 'db' ? (s.dbDead ? NaN : r.primary) : -1);

  return (
    <section class={`sim overload ${compact ? 'compact' : ''}`}>
      {!compact && <><h3>The overload lab</h3><p class="lead">Send traffic until something breaks. Red balls are people who got an error. Then fix it.</p></>}
      <div class="pit">
        <canvas ref={cv} role="img" aria-label={`Live system: ${s.servers} servers, ${big(s.rps)} requests a second, ${Math.round(r.errors * 100)}% failing`} />
        {tags.map((t) => { const u = use(t.id); return <span key={t.id} class={`tag ${u > 1 ? 'dead' : u > 0.8 ? 'hot' : ''}`} style={{ left: `${t.x}px`, top: `${t.y}px` }}>{label(t.id)}{Number.isNaN(u) ? ' down' : u >= 0 ? ` ${u > 9.99 ? '999+' : Math.round(u * 100)}%` : ''}</span>; })}
      </div>
      <div class="side">
        <p class={`say ${mood}`} aria-live="polite">{say}</p>
        <div class="stats">
          <Stat v={big(r.served)} l="answered per second" />
          <Stat v={`${(r.errors * 100).toFixed(r.errors && r.errors < 0.1 ? 1 : 0)}%`} l="failing" />
          <Stat v={`${Math.round(r.latency)} ms`} l="typical wait" />
        </div>
        <div class="ctl">
          <Range label="Requests per second" value={log} min={1} max={4.7} step={0.01} show={big(s.rps)} on={(v) => { setLog(v); up({ rps: Math.round(10 ** v) }); }} />
          <Range label="Servers" value={s.servers} min={1} max={6} on={(v) => up({ servers: v })} />
          <Range label="Read copies of the database" value={s.replicas} min={0} max={3} on={(v) => up({ replicas: v })} />
        </div>
        <div class="ctl">
          <button type="button" class={`btn ${s.cache ? '' : 'quiet'}`} aria-pressed={s.cache} onClick={() => up({ cache: !s.cache })}>{s.cache ? 'Remove cache' : 'Add cache'}</button>
          <button type="button" class="btn quiet" onClick={() => up({ dead: s.dead >= s.servers ? 0 : s.dead + 1 })}>{s.dead >= s.servers ? 'Revive servers' : 'Kill a server'}</button>
          <button type="button" class="btn quiet" aria-pressed={s.dbDead} onClick={() => up({ dbDead: !s.dbDead })}>{s.dbDead ? 'Revive database' : 'Kill database'}</button>
          <button type="button" class="btn quiet" onClick={() => { set(START); setLog(Math.log10(START.rps)); }}>Start again</button>
        </div>
      </div>
    </section>
  );
}
