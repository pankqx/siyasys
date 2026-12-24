import { useMemo, useState } from 'preact/hooks';
import { big, bytes, estimate, lookup, MIN_YEAR, nines, owner, ring, span, type Policy, type Slot } from '../../lib/models.ts';
import { Range, Seg, Sim, Stat, useTick } from './ui.tsx';

/* 1. Latency numbers at human speed */
const NUMS: [string, number][] = [['Read from the CPU’s own cache', 1], ['Read from main memory', 100], ['Read from an SSD', 100_000], ['Round trip inside a data centre', 500_000], ['Read from a spinning disk', 5_000_000], ['Round trip across an ocean', 150_000_000]];
const human = (ns: number) => { const s = ns; return s < 60 ? `${s} second${s === 1 ? '' : 's'}` : s < 3600 ? `${(s / 60).toFixed(1)} minutes` : s < 86400 ? `${(s / 3600).toFixed(1)} hours` : s < 31557600 ? `${Math.round(s / 86400)} days` : `${(s / 31557600).toFixed(1)} years`; };
const real = (ns: number) => (ns < 1000 ? `${ns} ns` : ns < 1e6 ? `${ns / 1000} µs` : `${ns / 1e6} ms`);
export function HumanTime() {
  const [i, set] = useState(1);
  return (
    <Sim title="Time, slowed down a billion times" lead="Imagine one nanosecond lasted a full second. Pick an operation and feel how long the computer waits.">
      <div class="rows">{NUMS.map(([n, v], k) => (
        <button type="button" class="row" aria-pressed={k === i} onClick={() => set(k)}>
          <span>{n}</span><span class="track"><i class={k === i ? 'hot' : ''} style={{ width: `${(Math.log10(v) + 0.6) * 11}%` }} /></span><b>{real(v)}</b>
        </button>))}
      </div>
      <p class="say">{NUMS[i][0]} would feel like <strong>{human(NUMS[i][1])}</strong>. The bars grow by powers of ten, so each step to the right is ten times longer. Figures are rounded and typical.</p>
    </Sim>
  );
}

/* 2. Estimation */
export function Estimator() {
  const [u, setU] = useState(7), [a, setA] = useState(2), [rw, setRw] = useState(50), [kb, setKb] = useState(1), [peak, setPeak] = useState(3);
  const users = Math.round(10 ** u), e = estimate({ users, actions: a, readsPerWrite: rw, kb, peak, years: 5 });
  return (
    <Sim title="The estimator" lead="Describe a product and see what it needs. The sums are written out so you can learn to do them on paper.">
      <div class="ctl">
        <Range label="People using it each day" value={u} min={3} max={9} step={0.1} show={big(users)} on={setU} />
        <Range label="Things each person saves a day" value={a} min={1} max={50} on={setA} />
        <Range label="Reads for every save" value={rw} min={1} max={500} on={setRw} />
        <Range label="Size of each item" value={kb} min={0.1} max={2000} step={0.1} show={bytes(kb * 1000)} on={setKb} />
        <Range label="Peak compared with average" value={peak} min={1} max={10} show={`${peak}×`} on={setPeak} />
      </div>
      <div class="stats"><Stat v={big(e.peakWrites)} l="writes per second at peak" /><Stat v={big(e.peakReads)} l="reads per second at peak" /><Stat v={bytes(e.total)} l="stored after 5 years" /><Stat v={`${bytes(e.egress)}/s`} l="sent out at peak" /></div>
      <ol class="say sums">
        <li>Writes: {big(users)} people × {a} ÷ 86,400 seconds = {big(e.writes)} a second on average, × {peak} at peak.</li>
        <li>Reads: {big(e.writes)} × {rw} = {big(e.reads)} a second on average, × {peak} at peak.</li>
        <li>Storage: {bytes(e.perDay)} a day × 365 × 5 years × 3 copies = {bytes(e.total)}.</li>
        <li>Servers: at about 1,000 requests a second each, roughly {big(Math.max(2, Math.ceil((e.peakReads + e.peakWrites) / 1000)))} to survive the peak.</li>
      </ol>
    </Sim>
  );
}

/* 3. Availability */
export function Nines() {
  const [n, setN] = useState(2), [copies, setC] = useState(1), [chain, setK] = useState(3);
  const one = 1 - 10 ** -n, all = nines(one, copies, chain), pc = (v: number) => `${(v * 100).toFixed(6).replace(/(\.\d\d*?)0+$/, '$1').replace(/\.0$/, '')}%`;
  return (
    <Sim title="How nines add up" lead="Every step in a chain must work. Spare copies of a step mean only one of them has to.">
      <div class="ctl">
        <Range label="Each part works" value={n} min={1} max={4} step={0.5} show={pc(one)} on={setN} />
        <Range label="Steps in the chain" value={chain} min={1} max={10} on={setK} />
        <Range label="Copies of each step" value={copies} min={1} max={3} on={setC} />
      </div>
      <div class="chain" aria-hidden="true">{Array.from({ length: chain }, () => <span>{Array.from({ length: copies }, () => <i />)}</span>)}</div>
      <div class="stats"><Stat v={pc(all)} l="whole system works" /><Stat v={span((1 - all) * MIN_YEAR)} l="broken per year" /><Stat v={span((1 - all) * MIN_YEAR / 12)} l="broken per month" /></div>
      <p class="say">{copies === 1 && chain > 1 ? `The chain is worse than any single part: ${pc(one)} multiplied by itself ${chain} times.` : copies > 1 ? 'Copies help enormously, but only if they fail for different reasons. Two copies in one building share one power cut.' : 'One part, no spare. Its downtime is your downtime.'}</p>
    </Sim>
  );
}

/* 4. Request journey */
export function Journey() {
  const [km, setKm] = useState(8000), [warm, setWarm] = useState(false), [edge, setEdge] = useState(false);
  const dist = edge ? Math.min(km, 200) : km, rtt = Math.max(1, Math.round((dist * 2) / 200000 * 1000 * 1.5));
  const steps: [string, number, string][] = [
    ['DNS lookup', warm ? 0 : 25, 'Turn the name into an address'],
    ['TCP handshake', warm ? 0 : rtt, 'One round trip to say hello'],
    ['TLS 1.3 handshake', warm ? 0 : rtt, 'One round trip to agree on secret keys'],
    ['Request and first byte', rtt + (edge ? 2 : 40), edge ? 'One round trip, answered from a nearby copy' : 'One round trip, plus 40 ms of work on the server'],
    ['Download', Math.max(4, Math.round(rtt * 0.6)), 'The rest of the page arrives'],
  ];
  const total = steps.reduce((s, x) => s + x[1], 0); let at = 0;
  return (
    <Sim title="Where the time goes" lead="Move the server further away. Then visit a second time, or put a copy nearby.">
      <div class="ctl">
        <Range label="Distance to the server" value={km} min={50} max={16000} step={50} show={`${km.toLocaleString('en')} km`} on={setKm} />
        <button type="button" class={`btn ${warm ? '' : 'quiet'}`} aria-pressed={warm} onClick={() => setWarm(!warm)}>{warm ? 'Second visit' : 'First visit'}</button>
        <button type="button" class={`btn ${edge ? '' : 'quiet'}`} aria-pressed={edge} onClick={() => setEdge(!edge)}>{edge ? 'Copy nearby: on' : 'Copy nearby: off'}</button>
      </div>
      <div class="falls">{steps.map(([n, ms, why]) => { const left = at; at += ms; return (
        <div><span>{n}<small>{ms ? why : 'Already done, so skipped'}</small></span><span class="lane"><i style={{ marginLeft: `${(left / Math.max(total, 1)) * 100}%`, width: `${(ms / Math.max(total, 1)) * 100}%` }} /></span><b>{ms} ms</b></div>); })}
      </div>
      <p class="say">Total <strong>{total} ms</strong>. One round trip over this distance takes about {rtt} ms, and no amount of money makes light go faster in glass. You win by making fewer trips or shorter ones.</p>
    </Sim>
  );
}

/* 5. Waiting versus busyness */
export function Queueing() {
  const [u, set] = useState(60), svc = 10, w = svc / (1 - u / 100);
  const pts = Array.from({ length: 97 }, (_, i) => `${40 + i * 5.6},${206 - Math.min(200, (svc / (1 - i / 100)) * 0.62)}`).join(' ');
  return (
    <Sim title="Why busy servers feel slow" lead="Each request needs 10 ms of work. Watch what happens to the total time as the server gets busier.">
      <svg class="curve" viewBox="0 0 620 240" role="img" aria-label={`At ${u}% busy a request takes about ${Math.round(w)} milliseconds`}>
        <path d="M40 206H590" stroke="currentColor" stroke-opacity=".35" /><polyline points={pts} fill="none" stroke="var(--yes)" stroke-width="4" stroke-linejoin="round" />
        <circle cx={40 + u * 5.6} cy={206 - Math.min(200, w * 0.62)} r="9" fill="var(--go)" />
        {[0, 25, 50, 75].map((x) => <text x={40 + x * 5.6} y="230" text-anchor="middle">{x}%</text>)}<text x="586" y="230" text-anchor="end">busy</text>
      </svg>
      <div class="ctl"><Range label="How busy the server is" value={u} min={0} max={96} show={`${u}%`} on={set} /></div>
      <p class="say">At {u}% busy, a request takes about <strong>{Math.round(w)} ms</strong>, of which {Math.round(w - svc)} ms is waiting in line. {u >= 80 ? 'Past 80%, small bumps in traffic cause big jumps in waiting.' : 'There is still room to breathe.'} This is the classic single-queue model with random arrivals.</p>
    </Sim>
  );
}

/* 6. Load balancing algorithms */
type Q = { q: number[]; done: number };
const ALG = ['Round robin', 'Random', 'Least connections', 'Two choices'] as const;
export function Balancer() {
  const [alg, setAlg] = useState<(typeof ALG)[number]>('Round robin'), [slow, setSlow] = useState(true), [run, setRun] = useState(true);
  const fresh = () => ({ s: Array.from({ length: 4 }, (): Q => ({ q: [], done: 0 })), n: 0, waits: [] as number[] });
  const [st, set] = useState(fresh);
  useTick(run, 260, () => set((o) => {
    const s = o.s.map((x, i) => { const speed = slow && i === 2 ? 0.25 : 1, q = [...x.q]; let done = x.done; if (q.length) { q[0] -= speed; if (q[0] <= 0) { q.shift(); done++; } } return { q, done }; });
    let n = o.n; const waits = [...o.waits];
    for (let k = 0; k < (n % 3 === 0 ? 2 : 1); k++) {
      const len = (i: number) => s[i].q.length, any = () => Math.floor(Math.random() * 4);
      let to = n % 4;
      if (alg === 'Random') to = any(); else if (alg === 'Least connections') to = [0, 1, 2, 3].reduce((a, b) => (len(b) < len(a) ? b : a)); else if (alg === 'Two choices') { const a = any(), b = (a + 1 + Math.floor(Math.random() * 3)) % 4; to = len(a) <= len(b) ? a : b; }
      waits.push((len(to) + 1) * (slow && to === 2 ? 4 : 1)); if (len(to) < 14) s[to].q.push(1.8); n++;
    }
    return { s, n, waits: waits.slice(-60) };
  }));
  const sorted = [...st.waits].sort((a, b) => a - b), p = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;
  return (
    <Sim title="Who gets the next request?" lead="Server 3 is four times slower than the rest. Change the rule and watch its line.">
      <Seg label="Rule" value={alg} options={ALG} on={(v) => { setAlg(v); set(fresh()); }} />
      <div class="lines">{st.s.map((x, i) => <div><span>Server {i + 1}{slow && i === 2 ? ' (slow)' : ''}</span><span class="dots" aria-label={`${x.q.length} waiting`}>{x.q.map(() => <i class={x.q.length > 7 ? 'hot' : ''} />)}</span><b>{x.done} done</b></div>)}</div>
      <div class="stats"><Stat v={p(0.5)} l="typical wait (1 means one quick request)" /><Stat v={p(0.95)} l="wait for the unluckiest 1 in 20" /></div>
      <div class="ctl"><button type="button" class="btn" onClick={() => setRun(!run)}>{run ? 'Pause' : 'Play'}</button><button type="button" class="btn quiet" onClick={() => { setSlow(!slow); set(fresh()); }}>{slow ? 'Make server 3 fast' : 'Make server 3 slow'}</button></div>
    </Sim>
  );
}

/* 7. Cache eviction */
const KEYS = 'ABCDEFGHIJ'.split('');
export function CacheBox() {
  const [size, setSize] = useState(4), [pol, setPol] = useState<Policy>('LRU'), [run, setRun] = useState(false);
  const zero = { slots: [] as Slot[], t: 0, hits: 0, last: '', hit: false, out: null as string | null };
  const [st, set] = useState(zero);
  const ask = (k: string) => set((o) => { const r = lookup(o.slots, k, size, pol, o.t); return { slots: r.slots, t: o.t + 1, hits: o.hits + +r.hit, last: k, hit: r.hit, out: r.out }; });
  useTick(run, 420, () => { const x = Math.random(); ask(KEYS[Math.min(9, Math.floor(10 * x * x * x))]); });
  return (
    <Sim title="A cache you can fill" lead="Ask for letters. The cache keeps only a few, so it must choose what to forget. Early letters are more popular when it plays by itself.">
      <div class="ctl"><Seg label="Forget rule" value={pol} options={['LRU', 'LFU', 'FIFO'] as const} on={(v) => { setPol(v); set(zero); }} /><Range label="Room in the cache" value={size} min={2} max={8} on={(v) => { setSize(v); set(zero); }} /></div>
      <div class="keys">{KEYS.map((k) => <button type="button" onClick={() => ask(k)}>{k}</button>)}</div>
      <div class="slots">{Array.from({ length: size }, (_, i) => { const s = st.slots[i]; return <span class={s ? (s.key === st.last ? (st.hit ? 'hit' : 'new') : 'on') : ''}>{s ? <><b>{s.key}</b><small>used {s.hits}×</small></> : ''}</span>; })}</div>
      <p class={`say ${st.last ? (st.hit ? 'good' : '') : ''}`} aria-live={run ? 'off' : 'polite'}>{!st.last ? 'Press a letter to ask for it.' : st.hit ? `${st.last} was in the cache. Instant answer.` : `${st.last} was not there, so we made the slow trip and kept a copy.${st.out ? ` ${st.out} was forgotten to make room.` : ''}`}</p>
      <div class="stats"><Stat v={st.t ? `${Math.round((st.hits / st.t) * 100)}%` : '–'} l="hit rate" /><Stat v={st.t} l="questions asked" /></div>
      <div class="ctl"><button type="button" class="btn" onClick={() => setRun(!run)}>{run ? 'Pause' : 'Play by itself'}</button><button type="button" class="btn quiet" onClick={() => set(zero)}>Empty it</button></div>
    </Sim>
  );
}

/* 8. Consistent hashing */
const COL = ['#d8503f', '#2f8f8b', '#f2b632', '#2458a6', '#8c2f5c', '#6a9a2d', '#e07b39', '#5a5f73'];
const NAMES = 'ABCDEFGH'.split('');
const SAMPLE = Array.from({ length: 2000 }, (_, i) => `user:${i}`);
export function Ring() {
  const [n, setN] = useState(4), [v, setV] = useState(1), [moved, setMoved] = useState<{ ring: number; mod: number; from: number; to: number } | null>(null);
  const r = useMemo(() => ring(NAMES.slice(0, n), v), [n, v]);
  const share = useMemo(() => { const c: Record<string, number> = {}; for (const k of SAMPLE) { const o = owner(r, k); c[o] = (c[o] ?? 0) + 1; } return NAMES.slice(0, n).map((x) => (c[x] ?? 0) / SAMPLE.length); }, [r]);
  const change = (to: number) => {
    const b = ring(NAMES.slice(0, to), v), num = (k: string) => +k.slice(5) * 7919 + 13;
    setMoved({ from: n, to, ring: SAMPLE.filter((k) => owner(r, k) !== owner(b, k)).length / SAMPLE.length, mod: SAMPLE.filter((k) => num(k) % n !== num(k) % to).length / SAMPLE.length }); setN(to);
  };
  const pt = (a: number, d: number) => `${150 + Math.sin(a * 2 * Math.PI) * d},${150 - Math.cos(a * 2 * Math.PI) * d}`;
  return (
    <Sim title="The hash ring" lead="Every key belongs to the next server clockwise. Add a server and see how few keys have to move.">
      <div class="ringbox">
        <svg viewBox="0 0 300 300" role="img" aria-label={`Ring with ${n} servers`}>{r.map((x, i) => { const s = i ? r[i - 1].at : r[r.length - 1].at - 1, span = x.at - s; return span >= 0.9999 ? <circle cx="150" cy="150" r="118" fill="none" stroke={COL[NAMES.indexOf(x.n)]} stroke-width="34" /> : <path d={`M${pt(s, 118)}A118 118 0 ${span > 0.5 ? 1 : 0} 1 ${pt(x.at, 118)}`} fill="none" stroke={COL[NAMES.indexOf(x.n)]} stroke-width="34" />; })}{v < 6 && r.map((x) => { const [cx, cy] = pt(x.at, 118).split(','); return <><circle cx={cx} cy={cy} r="15" fill="#fff" stroke={COL[NAMES.indexOf(x.n)]} stroke-width="4" /><text x={cx} y={+cy + 6} text-anchor="middle" font-size="16" font-weight="700" fill="#14303a">{x.n}</text></>; })}</svg>
        <div class="lines">{share.map((s, i) => <div><span>Server {NAMES[i]}</span><span class="track"><i style={{ width: `${s * 100}%`, background: COL[i] }} /></span><b>{Math.round(s * 100)}%</b></div>)}</div>
      </div>
      <div class="ctl"><button type="button" class="btn" disabled={n > 7} onClick={() => change(n + 1)}>Add a server</button><button type="button" class="btn quiet" disabled={n < 3} onClick={() => change(n - 1)}>Remove a server</button><Range label="Points per server on the ring" value={v} min={1} max={100} on={(x) => { setV(x); setMoved(null); }} /></div>
      <p class="say" aria-live="polite">{moved ? <>Going from {moved.from} to {moved.to} servers moved <strong>{Math.round(moved.ring * 100)}%</strong> of keys. The simple rule “key number modulo server count” would have moved <strong>{Math.round(moved.mod * 100)}%</strong>.</> : v < 5 ? 'With one point each, the shares are uneven. Give every server more points and watch them level out.' : 'More points per server means fairer shares.'}</p>
    </Sim>
  );
}

/* 9. Token bucket */
export function TokenBucket() {
  const [cap, setCap] = useState(8), [rate, setRate] = useState(2), [tok, setTok] = useState(8), [log, setLog] = useState<boolean[]>([]);
  useTick(true, 100, () => setTok((t) => Math.min(cap, t + rate / 10)));
  const send = (k: number) => { let t = tok; const out: boolean[] = []; for (let i = 0; i < k; i++) { if (t >= 1) { t--; out.push(true); } else out.push(false); } setTok(t); setLog((l) => [...l, ...out].slice(-40)); };
  return (
    <Sim title="The token bucket" lead="Each request spends one token. Tokens drip back in at a steady pace. An empty bucket means “429, slow down”.">
      <div class="bucket"><div aria-hidden="true">{Array.from({ length: cap }, (_, i) => <i class={i < Math.floor(tok) ? 'on' : ''} />)}</div><p><b>{Math.floor(tok)}</b> tokens left</p></div>
      <div class="ctl"><button type="button" class="btn" onClick={() => send(1)}>Send 1 request</button><button type="button" class="btn quiet" onClick={() => send(10)}>Send a burst of 10</button></div>
      <div class="log" aria-hidden="true">{log.map((ok) => <i class={ok ? 'ok' : 'no'} />)}</div>
      <p class="say" aria-live="polite">{log.length ? `${log.filter(Boolean).length} of the last ${log.length} requests were accepted. ${log.at(-1) ? '' : 'The last one was refused with status 429.'}` : 'Send a burst and watch the bucket empty.'}</p>
      <div class="ctl"><Range label="Bucket size (burst)" value={cap} min={1} max={20} on={(v) => { setCap(v); setTok(Math.min(tok, v)); }} /><Range label="Tokens added per second (steady rate)" value={rate} min={1} max={10} on={setRate} /></div>
    </Sim>
  );
}

/* 10. Real-time delivery */
const WAYS = ['Polling', 'Long polling', 'Server-sent events', 'WebSocket'] as const;
const NEWS = [1.3, 2.1, 4.7, 5.2, 8.6];
export function Realtime() {
  const [way, setWay] = useState<(typeof WAYS)[number]>('Polling'), [gap, setGap] = useState(2);
  const X = (t: number) => 40 + t * 54, up = 52, dn = 178, hop = 0.18;
  const { arrows, trips, late } = useMemo(() => {
    const a: { t: number; dir: 1 | -1; kind: string }[] = []; let trips = 0; const seen: number[] = [];
    if (way === 'Polling') for (let t = 0; t <= 9.7; t += gap) { trips++; const got = NEWS.filter((n) => n <= t + hop && !seen.includes(n)); got.forEach((n) => { seen.push(n); lateList.push(t + 2 * hop - n); }); a.push({ t, dir: 1, kind: 'ask' }, { t: t + hop, dir: -1, kind: got.length ? 'news' : 'empty' }); }
    else if (way === 'Long polling') { let t = 0; const left = [...NEWS]; while (t < 9.8) { trips++; a.push({ t, dir: 1, kind: 'ask' }); const at = t + hop, n = left[0]; if (n === undefined) break; const send = Math.max(at, n); while (left.length && left[0] <= send) lateList.push(send + hop - left.shift()!); a.push({ t: send, dir: -1, kind: 'news' }); t = send + hop; } }
    else { trips = 1; a.push({ t: 0, dir: 1, kind: 'ask' }); if (way === 'WebSocket') { a.push({ t: 0.25, dir: -1, kind: 'open' }, { t: 3.2, dir: 1, kind: 'say' }, { t: 6.9, dir: 1, kind: 'say' }); } NEWS.forEach((n) => { a.push({ t: n, dir: -1, kind: 'news' }); lateList.push(hop); }); }
    return { arrows: a, trips, late: lateList.splice(0) };
  }, [way, gap]);
  const col: Record<string, string> = { ask: 'var(--soft)', empty: 'var(--soft)', news: 'var(--go)', open: 'var(--soft)', say: 'var(--yes)' };
  const tell = { Polling: 'The app keeps asking. Most answers are “nothing new”, and news waits until the next question.', 'Long polling': 'The server holds the question open until it has something to say. Quick, but every piece of news needs a fresh request.', 'Server-sent events': 'One request, and the server keeps talking. Simple and efficient when news flows only one way.', WebSocket: 'One connection, both directions. Green arrows are the app speaking without a new request.' }[way];
  return (
    <Sim title="Four ways to hear the news" lead="Five things happen on the server in ten seconds. See how each method delivers them.">
      <Seg label="Method" value={way} options={WAYS} on={setWay} />
      <div class="table"><svg class="curve" viewBox="0 0 620 230" style="min-width:520px" role="img" aria-label={tell}>
        <text x="40" y="30">Server</text><text x="40" y="208">App</text>
        <path d={`M40 ${up}H590M40 ${dn}H590`} stroke="currentColor" stroke-width="2" />
        {(way === 'Server-sent events' || way === 'WebSocket') && <rect x={X(0.2)} y={up} width={590 - X(0.2)} height={dn - up} fill="var(--yes)" opacity=".13" />}
        {arrows.map((q) => { const [x1, x2] = [X(q.t), X(q.t + hop)], [y1, y2] = q.dir > 0 ? [dn, up] : [up, dn], s = q.dir > 0 ? 1 : -1; return <g stroke={col[q.kind]} stroke-width={q.kind === 'news' || q.kind === 'say' ? 3.5 : 1.8} stroke-dasharray={q.kind === 'empty' ? '4 4' : undefined} fill="none"><path d={`M${x1} ${y1}L${x2} ${y2}`} /><path stroke-dasharray="none" d={`M${x2 - 7} ${y2 + 8 * s}L${x2} ${y2}L${x2 + 4} ${y2 + 10 * s}`} /></g>; })}
        {NEWS.map((n) => <circle cx={X(n)} cy={up} r="8" fill="var(--go)" />)}
      </svg></div>
      <div class="stats"><Stat v={trips} l={trips === 1 ? 'request in ten seconds' : 'requests in ten seconds'} /><Stat v={`${(late.reduce((a, b) => a + b, 0) / Math.max(late.length, 1)).toFixed(1)} s`} l="average delay for news" /></div>
      {way === 'Polling' && <div class="ctl"><Range label="Ask every" value={gap} min={0.5} max={5} step={0.5} show={`${gap} s`} on={setGap} /></div>}
      <p class="say">{tell}</p>
    </Sim>
  );
}
const lateList: number[] = [];
