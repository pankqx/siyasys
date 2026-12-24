import { useState } from 'preact/hooks';
import { sellSeats } from '../../lib/projects-models.ts';
import { Range, Seg, Sim, Stat, useTick } from './ui.tsx';

const WAYS = ['Look, then take', 'One step'] as const;
export function Seats() {
  const [way, setWay] = useState<(typeof WAYS)[number]>('Look, then take'), [buyers, setBuyers] = useState(400), [gap, setGap] = useState(40);
  const owners = sellSeats(buyers, gap, way === 'One step'), sold = owners.filter(Boolean).length, extra = owners.reduce((a, n) => a + Math.max(0, n - 1), 0);
  return (
    <Sim title="Sell 24 seats in one second" lead="Each square is a seat, and the number says how many people were told that it is theirs.">
      <Seg label="How a seat is taken" value={way} options={WAYS} on={setWay} />
      <div class="ctl"><Range label="Buyers in this second" value={buyers} min={10} max={1000} step={10} on={setBuyers} /><Range label="Time between looking and taking" value={gap} min={1} max={200} show={`${gap} ms`} on={setGap} /></div>
      <div class="seatmap">{owners.map((n) => <i class={n > 1 ? 'fight' : n ? 'one' : ''}>{n || ''}</i>)}</div>
      <div class="stats"><Stat v={sold} l="seats sold" /><Stat v={sold + extra} l="people told yes" /><Stat v={extra} l="too many" /></div>
      <p class={`say ${extra ? 'bad' : 'good'}`} aria-live="polite">{way === 'One step' ? 'The database looks and takes in one step, so there is no moment in between. The sliders can do what they like.' : extra ? `${extra} people hold a ticket for a seat that somebody else also has. A shorter gap makes this rarer, but only one step makes it impossible.` : 'No seat was sold twice this time. That is luck, and it is why this bug passes every test on a quiet laptop.'}</p>
    </Sim>
  );
}

type Phone = { last: number; got: number[]; online: boolean };
export function Tunnel() {
  const [memory, setMemory] = useState<'Remembers its last number' | 'Remembers nothing'>('Remembers nothing');
  const [s, set] = useState<Phone>({ last: 4, got: [1, 2, 3, 4], online: true });
  const careful = memory === 'Remembers its last number';
  useTick(s.last < 24, 900, () => set((p) => ({ ...p, last: p.last + 1, got: p.online ? [...p.got, p.last + 1] : p.got })));
  const flip = () => set((p) => (p.online ? { ...p, online: false } : { ...p, online: true, got: careful ? Array.from({ length: p.last }, (_, i) => i + 1) : p.got }));
  const lost = s.last - s.got.length;
  return (
    <Sim title="Ben goes through a tunnel" lead="The server numbers each message. Cut Ben's connection for a few seconds, bring him back, and look for holes.">
      <Seg label="Ben's phone" value={memory} options={['Remembers nothing', 'Remembers its last number'] as const} on={(v) => { setMemory(v); set({ last: 4, got: [1, 2, 3, 4], online: true }); }} />
      <div class="ctl"><div class="tries"><button type="button" class="btn" onClick={flip}>{s.online ? 'Enter the tunnel' : 'Leave the tunnel'}</button><button type="button" class="btn quiet" onClick={() => set({ last: 4, got: [1, 2, 3, 4], online: true })}>Start again</button></div></div>
      <div class="seatmap" role="img" aria-label={`Ben has ${s.got.length} of ${s.last} messages`}>{Array.from({ length: 24 }, (_, i) => <i class={i < s.last ? (s.got.includes(i + 1) ? 'one' : 'fight') : ''}>{i < s.last ? i + 1 : ''}</i>)}</div>
      <p class={`say ${s.online ? (lost ? 'bad' : 'good') : ''}`} aria-live="polite">{!s.online ? 'Ben is in the tunnel. The others keep writing, and the server keeps numbering.' : lost ? `${lost} messages are missing, and Ben does not even know it. New messages arrive as if nothing had happened.` : careful ? 'Whenever Ben comes back, his phone says "I have everything up to here", and the server sends the rest.' : 'All is well, as long as nobody drives through a tunnel. Try it.'}</p>
    </Sim>
  );
}
