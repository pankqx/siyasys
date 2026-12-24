import { useMemo, useState } from 'preact/hooks';
import { big, bundle, cardMemory, CENTRES, DISTRICT, forecast, fraudLine, MEANINGS, PHASES, phaseAt, probeSearch, STAGES, stageAt } from '../../lib/models.ts';
import { cssVars } from '../../lib/palette.ts';
import { draw, parse } from '../../lib/scene.ts';
import { Range, Seg, Sim, Stat, useTick } from './ui.tsx';

export function Batching() {
  const [n, setN] = useState(1), [rate, setRate] = useState(40), b = bundle(n, rate), over = !isFinite(b.slowest);
  return (
    <Sim title="Ride together" lead="One graphics card checks pictures. Alone, a picture takes 19 milliseconds. Thirty-two together take only 60.">
      <div class="ctl"><Range label="Pictures in a bundle" value={n} min={1} max={64} on={setN} /><Range label="Pictures arriving each second" value={rate} min={10} max={600} step={10} on={setRate} /></div>
      <div class="lift" aria-hidden="true">{Array.from({ length: 64 }, (_, i) => <i class={i < n ? 'on' : ''} />)}</div>
      <div class="stats"><Stat v={big(Math.round(b.capacity))} l="a second is the most this card manages" /><Stat v={over ? 'overloaded' : `${Math.round(b.load * 100)}%`} l="of the card in use" /><Stat v={over ? 'endless' : `${Math.round(b.slowest)} ms`} l="for the unluckiest picture" /></div>
      <p class="say" aria-live="polite">{over ? 'More arrives than the card can manage, so the queue grows for ever. Make the bundle larger.' : b.fill > 2 * b.work ? 'Most of the time is spent waiting for the bundle to fill. A real server stops waiting after a few milliseconds and leaves with empty seats.' : b.slowest > 150 ? 'Many pictures for little money, but everybody waits. Is that still within your promise?' : 'A good balance: the card is busy, and nobody waits for long.'}</p>
    </Sim>
  );
}

const BITS = ['16 bits', '8 bits', '4 bits'] as const;
export function Tokens() {
  const [users, setUsers] = useState(20), [k, setK] = useState(8), [bits, setBits] = useState<(typeof BITS)[number]>('16 bits');
  const m = cardMemory(users, k * 1000, parseInt(bits)), over = m.notes > m.room, w = (gb: number) => `${Math.min(100, (gb / 80) * 100)}%`;
  return (
    <Sim title="Who fills the memory?" lead="A card with 80 GB holds a model with 8 billion weights, and a notebook for every conversation.">
      <Seg label="Precision of the weights" value={bits} options={BITS} on={setBits} />
      <div class="ctl"><Range label="Conversations at once" value={users} min={1} max={200} on={setUsers} /><Range label="Length of each" value={k} min={1} max={64} show={`${k},000 tokens`} on={setK} /></div>
      <div class={`mem${over ? ' full' : ''}`} role="img" aria-label={`Weights ${m.weights} GB, reserve 8 GB, notebooks ${Math.round(m.notes)} GB of ${m.room} GB available`}><i class="weights" style={{ width: w(m.weights) }} /><i class="reserve" style={{ width: w(8) }} /><i class="notes" style={{ width: w(Math.min(m.notes, m.room)) }} /></div>
      <ul class="key"><li><i class="weights" />Weights, {m.weights} GB</li><li><i class="reserve" />Working space, 8 GB</li><li><i class="notes" />Notebooks, {m.notes < 10 ? m.notes.toFixed(1) : Math.round(m.notes)} GB</li></ul>
      <div class="stats"><Stat v={m.fits} l="conversations of this length fit" /><Stat v={over ? users - m.fits : 0} l="have to wait" /></div>
      <p class="say" aria-live="polite">{over ? 'Full. Shorter conversations help far more here than coarser weights. Try both and compare.' : m.notes > m.weights ? 'The notebooks already need more room than the model itself.' : 'Plenty of room. The weights are there only once, however many people talk to them.'}</p>
    </Sim>
  );
}

export function Vectors() {
  const [probe, setProbe] = useState(1), [q, setQ] = useState({ x: 0.5, y: 0.5 }), r = useMemo(() => probeSearch(q, probe), [q, probe]);
  const go = (dx: number, dy: number) => setQ({ x: Math.min(0.98, Math.max(0.02, q.x + dx)), y: Math.min(0.98, Math.max(0.02, q.y + dy)) });
  return (
    <Sim title="Find the ten nearest" lead={`A map of ${MEANINGS.length} texts. Tap it to ask a question there, or use the arrow keys. Only texts in the open districts are compared.`}>
      <div class="ctl"><Range label="Open districts" value={probe} min={1} max={12} show={`${probe} of 12`} on={setProbe} /></div>
      <svg class="city meanings" viewBox="0 0 400 400" tabIndex={0} role="application" aria-label={`Map of meanings. ${r.found} of the ten nearest texts found. Move with the arrow keys.`}
        onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); setQ({ x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height }); }}
        onKeyDown={(e) => { const d = ({ ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] } as Record<string, [number, number]>)[e.key]; if (d) { e.preventDefault(); go(...d); } }}>
        {MEANINGS.map((p, i) => r.open.includes(DISTRICT[i]) && <path d={`M${p.x * 400} ${p.y * 400}L${CENTRES[DISTRICT[i]].x * 400} ${CENTRES[DISTRICT[i]].y * 400}`} />)}
        {MEANINGS.map((p, i) => { const top = r.truth.includes(i), open = r.open.includes(DISTRICT[i]); return <circle cx={p.x * 400} cy={p.y * 400} r={top ? 6 : 3.4} class={top ? (open ? 'near' : 'missed') : open ? '' : 'shut'} />; })}
        <circle cx={q.x * 400} cy={q.y * 400} r="8" class="me" />
      </svg>
      <ul class="key"><li><i class="near" />Nearest, found</li><li><i class="missed" />Nearest, but missed</li></ul>
      <div class="stats"><Stat v={`${r.found} of 10`} l="nearest found, the recall" /><Stat v={r.compared} l={`compared, instead of all ${MEANINGS.length}`} /></div>
      <p class="say" aria-live="polite">{r.found === 10 ? (probe > 6 ? 'Everything found, but you compared nearly all of them. A few districts fewer would do.' : 'All ten found, although most of the map was never looked at.') : 'Some of the nearest live just across the border, in a district that is closed. Open one more.'}</p>
    </Sim>
  );
}

export function Threshold() {
  const [t, setT] = useState(50), f = fraudLine(t / 100), costs = Array.from({ length: 91 }, (_, i) => fraudLine((i + 5) / 100).cost), best = costs.indexOf(Math.min(...costs)) + 5;
  const X = (v: number) => 50 + ((v - 5) / 90) * 570, Y = (c: number) => 170 - Math.min(1, c / 20000) * 140;
  return (
    <Sim title="Where do you draw the line?" lead="100,000 payments, 100 of them fraud. The model gives each a score from 0 to 100, and you decide from which score to stop it.">
      <div class="ctl"><Range label="Stop from a score of" value={t} min={5} max={95} on={setT} /></div>
      <svg class="curve" viewBox="0 0 640 210" role="img" aria-label={`Total cost at this line: ${f.cost} euros. The lowest is at a score of ${best}.`}>
        <path d="M50 170H620" stroke="var(--line)" stroke-width="2" /><path d={costs.map((c, i) => `${i ? 'L' : 'M'}${X(i + 5).toFixed(1)} ${Y(c).toFixed(1)}`).join('')} fill="none" stroke="var(--ink)" stroke-width="3.5" stroke-linejoin="round" />
        <path d={`M${X(t)} 24V170`} stroke="var(--go)" stroke-width="2.5" stroke-dasharray="6 6" /><circle cx={X(t)} cy={Y(f.cost)} r="8" fill="var(--go)" />
        <text x="50" y="196">Stop almost everybody</text><text x="620" y="196" text-anchor="end">Stop almost nobody</text><text x="62" y="18">Cost of all mistakes</text>
      </svg>
      <div class="stats"><Stat v={`${f.caught} of 100`} l="frauds caught" /><Stat v={big(f.stopped)} l="honest customers stopped" /><Stat v={`${f.precision < 0.1 ? (f.precision * 100).toFixed(1) : Math.round(f.precision * 100)}%`} l="of the alarms are right" /><Stat v={`€${big(f.cost)}`} l="cost of all mistakes" /></div>
      <p class="say" aria-live="polite">{Math.abs(t - best) <= 4 ? 'Close to the cheapest line. It still lets some fraud through and offends some honest people, because no line avoids both.' : t < best ? 'You catch nearly everything, and you turn away crowds of honest people to do it.' : 'Hardly anybody is offended, and more and more fraud slips through.'} The model assumes 120 euros for a missed fraud and 15 for an offended customer.</p>
    </Sim>
  );
}

const TASKS = ['a parking garage chain', 'a shared shopping list', 'a hotel booking site', 'a vaccination appointment service', 'an online exam for 200,000 students', 'a smart doorbell with video', 'a train ticket app that works in tunnels', 'a food bank that shares out donations', 'a live results page for the Olympic Games', 'a second-hand marketplace', 'a library for a whole country', 'a bicycle rental service', 'a voting system for a TV show', 'a weather warning service'];
export function Interview() {
  const [task, setTask] = useState(0), [sec, setSec] = useState(0), [on, setOn] = useState(false);
  useTick(on && sec < 2700, 1000, () => setSec((s) => Math.min(2700, s + 1)));
  const min = sec / 60, i = phaseAt(min), p = PHASES[i], done = sec >= 2700, clock = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  return (
    <Sim title="Forty-five minutes" lead="Take a sheet of paper, start the clock and speak aloud. Or move the time to see what belongs where.">
      <p class="task">Design <b>{TASKS[task]}</b>.</p>
      <div class="tries"><button type="button" class="btn" onClick={() => { if (done) setSec(0); setOn(done || !on); }}>{on && !done ? 'Pause' : sec && !done ? 'Go on' : 'Start the clock'}</button><button type="button" class="btn quiet" onClick={() => { setTask((task + 1) % TASKS.length); setSec(0); setOn(false); }}>Another task</button></div>
      <div class="phases" aria-hidden="true">{PHASES.map((x, k) => { const from = k ? PHASES[k - 1].to : 0; return <span class={k === i ? 'now' : ''} style={{ flexGrow: x.to - from }}><i style={{ width: `${Math.min(1, Math.max(0, (min - from) / (x.to - from))) * 100}%` }} /><b>{x.name}</b></span>; })}</div>
      <div class="ctl"><Range label="Time" value={sec} min={0} max={2700} step={30} show={clock} on={setSec} /></div>
      <p class="say">{done ? 'Time is up. What did you leave out, and what would you do first next time? Write down one thing.' : <><b>{p.name}, until minute {p.to}.</b> {p.say}</>}</p>
    </Sim>
  );
}

export function Forecast() {
  const [growth, setGrowth] = useState(6), [now, setNow] = useState(1200), [lead, setLead] = useState(6), limit = 5000 * 0.7, f = forecast(now, growth, limit), left = f.full - lead;
  const X = (m: number) => 50 + (m / 24) * 570, Y = (v: number) => 190 - Math.min(1, v / 6000) * 165;
  const pts = f.load.map((v, i) => [X(i), Y(v)]).filter(([, y], i, a) => !i || a[i - 1][1] > 25.1 || y > 25.1), m = (n: number) => `${n < 10 ? n.toFixed(1).replace('.0', '') : Math.round(n)} months`;
  return (
    <Sim title="When will it be full?" lead="A database manages 5,000 writes a second. You want to stay below 70% of that, so that it remains quick.">
      <div class="ctl"><Range label="Writes at peak today" value={now} min={200} max={3400} step={100} show={`${big(now)} a second`} on={setNow} /><Range label="Growth each month" value={growth} min={0} max={25} show={`${growth}%`} on={setGrowth} /><Range label="Time to divide the database" value={lead} min={1} max={12} show={`${lead} ${lead === 1 ? 'month' : 'months'}`} on={setLead} /></div>
      <svg class="curve" viewBox="0 0 640 225" role="img" aria-label={isFinite(f.full) ? `The limit is reached after ${m(f.full)}` : 'The limit is never reached'}>
        <path d="M50 190H620" stroke="var(--line)" stroke-width="2" /><path d={`M50 ${Y(limit)}H620`} stroke="var(--go)" stroke-width="2.5" stroke-dasharray="7 6" /><text x="56" y={Y(limit) - 8}>70% of the limit</text>
        <path d={pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')} fill="none" stroke="var(--ink)" stroke-width="3.5" stroke-linejoin="round" />
        {left > 0 && left <= 24 && <path d={`M${X(left)} 190V${Y(now * (1 + growth / 100) ** left)}`} stroke="var(--yes)" stroke-width="3" />}{f.full <= 24 && <circle cx={X(f.full)} cy={Y(limit)} r="8" fill="var(--go)" />}
        <text x="50" y="216">Today</text><text x="335" y="216" text-anchor="middle">1 year</text><text x="620" y="216" text-anchor="end">2 years</text>
      </svg>
      <div class="stats"><Stat v={isFinite(f.full) ? m(f.full) : 'never'} l="until it is too full" /><Stat v={!isFinite(f.full) ? 'no hurry' : left <= 0 ? 'now' : `in ${m(left)}`} l="you have to begin" /><Stat v={`${(1 + growth / 100) ** 12 < 10 ? ((1 + growth / 100) ** 12).toFixed(1) : Math.round((1 + growth / 100) ** 12)} times`} l="today’s load in one year" /></div>
      <p class="say" aria-live="polite">{!isFinite(f.full) ? 'No growth, no date. But ask marketing before you relax.' : left <= 0 ? 'Too late to begin comfortably. You need something quick now, such as a larger machine or less writing, to win time for the real solution.' : left < 4 ? 'It looks like plenty of time, but the solution takes most of it. Put it in the next plan.' : 'You have time. Look again in three months, because growth rarely keeps to the plan.'}</p>
    </Sim>
  );
}

/** The city of the capstone. The number says from which stage a building stands there. */
const CITY: [number, string][] = [
  [0, 'home: server 7.6,3.2'], [1, 'd: db 11,3.2'], [1, 's: store 7.6,0'], [1, 'c: cdn 4.4,0'], [2, 'g: gate 4.4,3.2'], [2, 'w: server 7.6,6.4'], [2, 'r: cache 11,0'], [2, 'q: queue 4.4,6.4'], [2, 'p: replica 14.4,3.2'],
  [3, 'x: service 11,6.4'], [3, 'n: service 4.4,9.6'], [3, 'f: worker 7.6,9.6'], [4, 'd2: db 14.4,0'], [4, 'd3: db 14.4,6.4'], [4, 'l: queue 11,9.6'], [4, 'h: store 14.4,9.6'], [5, 'b1: big 1.2,0'], [5, 'b2: big 1.2,3.2'], [5, 'b3: big 1.2,6.4'], [5, 'b4: big 1.2,9.6'], [5, 'b5: clock 17.8,3.2'], [5, 'b6: big 17.8,6.4'],
];
const ROADS = ['home~d', 'home~s', 'c~s', 'g~home', 'g~q', 'home~w', 'd~r', 'd~p', 'w~x', 'q~n', 'n~f', 'p~d2', 'p~d3', 'x~l', 'l~h', 'b1~c', 'b2~g', 'b3~q', 'b4~n', 'p~b5', 'd3~b6'];
const city = (stage: number) => { const on = CITY.filter(([s]) => s <= stage).map(([, n]) => `${n} "."`), ids = on.map((n) => n.split(':')[0]); return draw(parse([...on, ...ROADS.map((r) => r.split('~')).filter(([a, b]) => ids.includes(a) && ids.includes(b)).map(([a, b]) => `${a} ~ ${b}`)].join('\n'))); };
export function Stages() {
  const [v, setV] = useState(1), people = Math.round(10 ** v), i = stageAt(people), s = STAGES[i], g = useMemo(() => city(i), [i]), view = useMemo(() => city(5).view, []), rps = people * 0.0005;
  return (
    <Sim title="From ten people to a billion" lead="Move the control, and watch the city grow. Each new building is there because the old city could no longer cope.">
      <div class="ctl"><Range label="People each day" value={v} min={1} max={9} step={0.1} show={big(people)} on={setV} /></div>
      <svg class="grow" style={cssVars(i * 3)} viewBox={view.map((n) => n.toFixed(0)).join(' ')} role="img" aria-label={`Stage ${i + 1}, ${s.name}: a city of ${g.buildings.length} buildings`}>
        {g.roads.map((f) => f.map((p) => <path d={p.d} fill={`var(--${p.t})`} />))}
        {g.orbs.map((o) => <circle key={o.d} class="orb" r="5"><animateMotion dur={`${Math.max(1.4, o.len / 85).toFixed(2)}s`} repeatCount="indefinite" {...{ path: o.d }} /></circle>)}
        {g.buildings.map(({ node, faces }) => <g key={node.id} class="rise">{faces.map((p) => <path d={p.d} fill={`var(--${p.t})`} />)}</g>)}
      </svg>
      <div class="stats"><Stat v={`Stage ${i + 1}`} l={s.name} /><Stat v={rps < 1 ? 'under 1' : big(Math.round(rps))} l="requests a second, roughly" /><Stat v={g.buildings.length} l={g.buildings.length === 1 ? 'building in the picture' : 'buildings in the picture'} /></div>
      <p class="say" aria-live="polite"><b>New at this stage:</b> {s.adds}. <b>What gives next:</b> {s.next}</p>
    </Sim>
  );
}
