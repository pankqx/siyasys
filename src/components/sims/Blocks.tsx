import { useMemo, useState } from 'preact/hooks';
import { big, CAFES, quadtree, snowflake, suggest, touches, WORDS } from '../../lib/models.ts';
import { Range, Sim, Stat } from './ui.tsx';

export function IdMaker() {
  const [made, setMade] = useState<{ ms: number; machine: number; seq: number }[]>([]), [machine, setMachine] = useState(7);
  const add = (n: number) => { const ms = Date.now(), old = made.filter((x) => x.ms === ms && x.machine === machine).length; setMade([...Array.from({ length: n }, (_, i) => ({ ms, machine, seq: old + i })).reverse(), ...made].slice(0, 6)); };
  const last = made[0], id = last && snowflake(last.ms, last.machine, last.seq);
  return (
    <Sim title="Stamp an ID" lead="Each ID packs three facts into 64 bits. Make a few, change the machine, and watch which bits move.">
      <div class="ctl"><Range label="Machine number" value={machine} min={0} max={1023} on={setMachine} /><div class="tries"><button type="button" class="btn" onClick={() => add(1)}>Make one</button><button type="button" class="btn quiet" onClick={() => add(3)}>Three in the same moment</button></div></div>
      {id ? <>
        <div class="bits" role="img" aria-label="The 64 bits: time, machine and counter"><span class="t">{id.bits.slice(0, 42)}</span><span class="m">{id.bits.slice(42, 52)}</span><span class="c">{id.bits.slice(52)}</span></div>
        <div class="stats"><Stat v={new Date(last.ms).toISOString().slice(11, 23)} l="time, 41 bits" /><Stat v={last.machine} l="machine, 10 bits" /><Stat v={last.seq} l="counter, 12 bits" /></div>
        <ol class="ids" aria-live="polite">{made.map((x) => <li>{snowflake(x.ms, x.machine, x.seq).id}</li>)}</ol>
      </> : <p class="say">Nothing yet. Make your first ID.</p>}
      {id && <p class="say">The newest is on top, and it is always the largest number, because time stands at the front. Nobody was asked for permission, and no two machines can ever make the same one.</p>}
    </Sim>
  );
}

export function Typeahead() {
  const [q, setQ] = useState('ca'), s = suggest(q), clean = q.trim().toLowerCase();
  return (
    <Sim title="Walk down the tree of letters" lead={`A tiny search box that knows ${WORDS.length} searches. Type a few letters and follow the path.`}>
      <div class="ctl"><label><span>Search for</span><input type="text" value={q} maxLength={14} spellcheck={false} autocomplete="off" onInput={(e) => setQ(e.currentTarget.value)} /></label></div>
      <div class="path" aria-hidden="true"><i>start</i>{[...clean].map((c, i) => <i class={i < s.depth ? 'on' : 'off'}>{c === ' ' ? '␣' : c}</i>)}</div>
      <ol class="hits" aria-live="polite">{s.top.map(([w, n]) => <li><span><b>{w.slice(0, clean.length)}</b>{w.slice(clean.length)}</span><small>{big(n)} searches</small></li>)}</ol>
      <p class="say">{!clean ? 'With no letters, you are at the root, and it offers the most popular searches of all.' : s.top.length ? `${s.depth} ${s.depth === 1 ? 'step' : 'steps'} down, and the best answers were already waiting there. ${s.below} ${s.below === 1 ? 'search begins' : 'searches begin'} with these letters, but nobody had to sort them now.` : 'The path ends here. No known search begins like this, so a real system would now look for typing mistakes.'}</p>
    </Sim>
  );
}

export function Nearby() {
  const [cap, setCap] = useState(6), [me, setMe] = useState({ x: 0.44, y: 0.42 }), r = 0.11;
  const cells = useMemo(() => quadtree(CAFES, cap), [cap]), hit = cells.filter((c) => touches(c, me, r)), looked = hit.reduce((a, c) => a + c.n, 0);
  const near = (p: { x: number; y: number }) => Math.hypot(p.x - me.x, p.y - me.y) <= r, found = CAFES.filter(near).length;
  const go = (dx: number, dy: number) => setMe({ x: Math.min(1, Math.max(0, me.x + dx)), y: Math.min(1, Math.max(0, me.y + dy)) });
  return (
    <Sim title="Cafés near me" lead={`${CAFES.length} cafés in one city. Tap the map to stand somewhere else, or use the arrow keys. Only the coloured squares are searched.`}>
      <div class="ctl"><Range label="A square splits when it holds more than" value={cap} min={2} max={40} show={`${cap} cafés`} on={setCap} /></div>
      <svg class="city" viewBox="0 0 400 400" tabIndex={0} role="application" aria-label={`Map. ${found} cafés within reach, ${looked} compared. Move with the arrow keys.`}
        onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); setMe({ x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height }); }}
        onKeyDown={(e) => { const d = ({ ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] } as Record<string, [number, number]>)[e.key]; if (d) { e.preventDefault(); go(...d); } }}>
        {cells.map((c) => <rect x={c.x * 400} y={c.y * 400} width={c.s * 400} height={c.s * 400} class={touches(c, me, r) ? 'on' : ''} />)}
        {CAFES.map((p) => <circle cx={p.x * 400} cy={p.y * 400} r="3.4" class={near(p) ? 'near' : ''} />)}
        <circle cx={me.x * 400} cy={me.y * 400} r={r * 400} class="reach" /><circle cx={me.x * 400} cy={me.y * 400} r="7" class="me" />
      </svg>
      <div class="stats"><Stat v={found} l="cafés within reach" /><Stat v={looked} l={`compared, instead of all ${CAFES.length}`} /><Stat v={hit.length} l={`of ${cells.length} squares searched`} /></div>
      <p class="say" aria-live="polite">{cap <= 4 ? 'Tiny squares: few cafés are compared for nothing, but there are many squares to look up.' : cap >= 25 ? 'Large squares: only a few lookups, but many cafés are compared for nothing.' : 'Small squares downtown, large ones in the suburbs. The tree adapts to where the cafés are.'}</p>
    </Sim>
  );
}
