import { useState } from 'preact/hooks';
import { assign, backlog, big, hash, POLICIES } from '../../lib/models.ts';
import { Range, Seg, Sim, Stat } from './ui.tsx';

const long = (s: number) => (s < 1 ? 'none' : s < 90 ? `${Math.round(s)} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);

export function Backlog() {
  const [rate, setRate] = useState(50), [spike, setSpike] = useState(3), [workers, setWorkers] = useState(6), [policy, setPolicy] = useState<(typeof POLICIES)[number]>('No limit');
  const b = backlog({ rate, spike, workers, policy }), top = Math.max(b.peak, b.limit * 1.2), y = (v: number) => 170 - (v / top) * 150;
  const say = b.peak === 0 ? 'The workers keep up all the time, even in the rush. Safe, but are you paying for workers that mostly rest?'
    : b.clear === null ? (rate > workers * 10 ? `Even on a calm day, ${rate} jobs arrive each second and only ${workers * 10} are finished. This line never ends. A queue cannot fix that, and more workers can.` : 'Two hours later, the line has still not cleared. The spare capacity after the rush is too small.')
    : policy === 'Drop the extra' && b.dropped ? `The line stays short, and the price is ${big(b.dropped)} lost jobs. Fine for old location updates, terrible for orders.`
    : policy === 'Slow the sender' && b.mostHeld ? `Nothing is lost and memory is safe, but up to ${big(b.mostHeld)} jobs wait on the sender’s side. The line has moved, not vanished.`
    : `The rush lasts 10 minutes, and the line is gone at minute ${b.clear}. The queue turned a flood into a steady stream.`;
  return (
    <Sim title="Watch a line grow" lead="Two hours of a queue. A rush begins at minute 10 and ends at minute 20. Each worker finishes 10 jobs a second.">
      <div class="ctl"><Range label="Jobs a second, normally" value={rate} min={10} max={100} step={5} on={setRate} /><Range label="During the rush" value={spike} min={1} max={6} step={0.5} show={`${spike}× as many`} on={setSpike} /><Range label="Workers" value={workers} min={1} max={30} on={setWorkers} /></div>
      <Seg label="When the queue is full" value={policy} options={POLICIES} on={setPolicy} />
      <svg class="curve" viewBox="0 0 640 200" role="img" aria-label={`The queue reaches ${big(b.peak)} jobs at its longest`}>
        <rect x={640 / 12} y="10" width={640 / 12} height="160" fill="currentColor" opacity="0.08" />
        <path d={`M0,170 ${b.line.map((v, i) => `L${(i * 640) / 120},${y(v)}`).join(' ')} L640,170 Z`} fill="var(--go)" opacity="0.85" />
        {policy !== 'No limit' && <line x1="0" x2="640" y1={y(b.limit)} y2={y(b.limit)} stroke="currentColor" stroke-dasharray="6 6" stroke-width="2" />}
        <line x1="0" x2="640" y1="170" y2="170" stroke="currentColor" stroke-width="2" />
        <text x="0" y="193">start</text><text x="80" y="193" text-anchor="middle">rush</text><text x="320" y="193" text-anchor="middle">1 hour</text><text x="640" y="193" text-anchor="end">2 hours</text>
      </svg>
      <div class="stats"><Stat v={big(b.peak)} l="jobs waiting at worst" /><Stat v={long(b.wait)} l="longest wait in the queue" /><Stat v={big(b.dropped)} l="jobs lost" /></div>
      <p class="say" aria-live="polite">{say}</p>
    </Sim>
  );
}

const PEOPLE = ['Ana', 'Bo', 'Cy', 'Dan', 'Eli'], PARTS = 3;
const spot = (k: string) => Math.floor(hash(k) * PARTS);
export function LogTape() {
  const [log, setLog] = useState<string[][]>(() => ['Ana', 'Bo', 'Cy', 'Ana', 'Dan', 'Eli', 'Bo'].reduce((l, k) => l.map((p, i) => (i === spot(k) ? [...p, k] : p)), [[], [], []] as string[][]));
  const [at, setAt] = useState([0, 0, 0]), [readers, setReaders] = useState(2), [last, setLast] = useState('');
  const who = assign(PARTS, readers), of = (p: number) => who.findIndex((x) => x.includes(p)) + 1, behind = log.reduce((s, p, i) => s + p.length - at[i], 0);
  return (
    <Sim title="Play with a log" lead="Three partitions, and one group of readers. Send events, let the group read, then rewind and read them all again.">
      <div class="keys names">{PEOPLE.map((k) => <button type="button" disabled={log[spot(k)].length >= 9} onClick={() => { setLog(log.map((p, i) => (i === spot(k) ? [...p, k] : p))); setLast(`${k} always goes to partition ${spot(k)}, so the events for ${k} stay in order.`); }}>{k}</button>)}</div>
      <div class="tapes">{log.map((p, i) => <div><span>Partition {i}<small>reader {of(i)}</small></span><div>{p.map((k, o) => <i class={o < at[i] ? 'read' : ''}><b>{k}</b><small>{o}</small></i>)}</div></div>)}</div>
      <div class="ctl"><Range label="Readers in the group" value={readers} min={1} max={5} on={(v) => { setReaders(v); setLast(v > PARTS ? `Only 3 partitions exist, so ${v - PARTS} ${v - PARTS === 1 ? 'reader has' : 'readers have'} nothing to do.` : `The partitions were shared out again among ${v} ${v === 1 ? 'reader' : 'readers'}.`); }} /></div>
      <div class="ctl"><button type="button" class="btn" disabled={!behind} onClick={() => { const n = [...at]; for (const w of who) { const p = w.find((x) => n[x] < log[x].length); if (p !== undefined) n[p]++; } setAt(n); setLast('Each reader took one event and moved its bookmark. The events themselves are still there.'); }}>Every reader reads one</button><button type="button" class="btn quiet" onClick={() => { setAt([0, 0, 0]); setLast('Back to offset 0. Nothing was deleted, so everything can be read again.'); }}>Rewind</button></div>
      <p class="say" aria-live="polite">{last || 'Dark events are still unread. The small number is the offset.'} {behind ? `The group is ${behind} behind.` : 'The group has caught up.'}</p>
    </Sim>
  );
}
