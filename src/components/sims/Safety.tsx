import { useState } from 'preact/hooks';
import { big, blast, breakerCall, layout, LAYOUTS, RETRIES, storm, type Breaker } from '../../lib/models.ts';
import { Range, Seg, Sim, Stat } from './ui.tsx';

export function Storm() {
  const [policy, setPolicy] = useState<(typeof RETRIES)[number]>('At once'), [cap, setCap] = useState(200);
  const s = storm(policy, cap), bar = 640 / 60;
  return (
    <Sim title="Three thousand people press again" lead="A server hiccups, and 3,000 clients lose their connection at the same moment. How should they come back?">
      <Seg label="Clients try again" value={policy} options={RETRIES} on={setPolicy} />
      <div style="height:14px" />
      <div class="ctl"><Range label="The server can take back, each second" value={cap} min={100} max={1000} step={50} on={setCap} /></div>
      <svg class="curve" viewBox="0 0 640 200" role="img" aria-label={`The highest load is ${big(s.peak)} attempts in one second`}>
        {s.load.slice(0, 60).map((v, i) => { const h = (v / 3000) * 155; return <rect x={i * bar} width={bar - 2} y={170 - h} height={h} fill={v > cap ? 'var(--go)' : 'var(--yes)'} />; })}
        <line x1="0" x2="640" y1={170 - (cap / 3000) * 155} y2={170 - (cap / 3000) * 155} stroke="currentColor" stroke-dasharray="6 6" stroke-width="2" />
        <line x1="0" x2="640" y1="170" y2="170" stroke="currentColor" stroke-width="2" />
        <text x="0" y="193">hiccup</text><text x="320" y="193" text-anchor="middle">30 seconds later</text><text x="640" y="193" text-anchor="end">1 minute</text>
      </svg>
      <div class="stats"><Stat v={s.done ? `${s.done} s` : 'over 2 min'} l="until everybody is back" /><Stat v={big(s.calls)} l="attempts in total" /><Stat v={big(s.left)} l="still waiting after 2 minutes" /></div>
      <p class="say" aria-live="polite">{policy === 'At once' ? 'A wall of attempts, every second. The server is so busy refusing people that it can hardly let anybody in.' : policy === 'Every 5 seconds' ? 'The server rests for four seconds, and then everyone knocks together again. The waiting did not spread them out.' : policy === 'Backoff' ? 'Far fewer attempts, but everyone still waits for exactly the same time. The crowd stays a crowd, and it only meets less often.' : 'Each client picks a random moment inside its waiting time. The crowd melts into a stream that the server can handle.'} The dashed line is what the server can take.</p>
    </Sim>
  );
}

export function BreakerBox() {
  const [b, setB] = useState<Breaker>({ state: 'closed', fails: 0, rest: 0 }), [healthy, setHealthy] = useState(true), [log, setLog] = useState<('ok' | 'timeout' | 'refused')[]>([]);
  const last = log.at(-1), spent = log.filter((x) => x === 'timeout').length * 2;
  return (
    <Sim title="Trip the switch" lead="Your shop calls a payment service. Break the service, keep calling, and watch the breaker protect you. Then repair it.">
      <div class="stages" aria-hidden="true">{([['closed', 'calls go through'], ['open', 'calls are refused at once'], ['half-open', 'one trial call']] as const).map(([n, l]) => <div class={b.state === n ? `on ${n}` : ''}><b>{n}</b><small>{l}</small></div>)}</div>
      <div class="ctl">
        <button type="button" class="btn" onClick={() => { const r = breakerCall(b, healthy); setB(r.b); setLog([...log, r.result].slice(-40)); }}>Make a call</button>
        <button type="button" class="btn quiet" aria-pressed={!healthy} onClick={() => setHealthy(!healthy)}>{healthy ? 'Break the service' : 'Repair the service'}</button>
      </div>
      <div class="log" aria-hidden="true">{log.map((x) => <i class={x === 'ok' ? '' : x === 'timeout' ? 'no' : 'skip'} />)}</div>
      <p class="say" aria-live="polite">{!last ? 'The breaker is closed, like a light switch that lets the current through.' : last === 'ok' ? 'The call worked, and the count of failures is back to zero.' : last === 'timeout' ? (b.state === 'open' ? 'Another failure. The breaker opens, so the next calls will not even be tried.' : `The customer waited 2 seconds for nothing. Failure ${b.fails} of 3.`) : b.state === 'half-open' ? 'Refused at once. But the rest is over, so the next call will be let through as a test.' : 'Refused within a millisecond. The customer sees “please try another way to pay”, and the service gets some peace.'}</p>
      <div class="stats"><Stat v={healthy ? 'healthy' : 'broken'} l="payment service" /><Stat v={`${spent} s`} l="wasted on timeouts" /><Stat v={log.filter((x) => x === 'refused').length} l="calls refused at once" /></div>
    </Sim>
  );
}

export function Shuffle() {
  const [kind, setKind] = useState<(typeof LAYOUTS)[number]>('All together'), [bad, setBad] = useState(3);
  const b = blast(kind, bad), all = layout(kind);
  return (
    <Sim title="One poisonous customer" lead="28 customers share 8 workers. One customer sends requests that crash every worker they touch. Tap a customer to make them the guilty one.">
      <Seg label="How customers are placed" value={kind} options={LAYOUTS} on={setKind} />
      <div class="slots workers" role="img" aria-label={`${b.broken.length} of 8 workers are down`}>{Array.from({ length: 8 }, (_, i) => <i class={b.broken.includes(i) ? 'dead' : ''}>{i + 1}</i>)}</div>
      <div class="people">{b.hit.map((h, i) => <button type="button" aria-pressed={i === bad} aria-label={`Customer ${i + 1}, ${h === 1 ? 'down' : h ? 'half capacity' : 'fine'}`} class={h === 1 ? 'down' : h ? 'half' : ''} onClick={() => setBad(i)}>{all[i].length > 2 ? 'all' : all[i].map((x) => x + 1).join('·')}</button>)}</div>
      <div class="stats"><Stat v={b.down} l="customers completely down" /><Stat v={b.half} l="on half their workers" /><Stat v={28 - b.down - b.half} l="who notice nothing" /></div>
      <p class="say" aria-live="polite">{kind === 'All together' ? 'Everyone shares everything, including the disaster.' : kind === 'Four groups' ? 'The damage stays in one group. Six innocent customers were unlucky enough to be in it.' : 'No two customers have the same pair of workers. Those who share one worker with the guilty customer still have another, so a retry succeeds.'}</p>
    </Sim>
  );
}
