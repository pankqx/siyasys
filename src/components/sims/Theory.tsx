import { useState } from 'preact/hooks';
import { bloomBits, raftFlip, raftStart, raftTick, raftWrite, type Raft } from '../../lib/models.ts';
import { Range, Sim, Stat } from './ui.tsx';

export function Election() {
  const [s, set] = useState<Raft>(raftStart), [msg, say] = useState('Machine 1 leads, and everyone has entry 1. Tap a machine to switch it off.');
  const up = s.nodes.filter((n) => n.up).length, names = (i: number) => `Machine ${i + 1}`;
  return (
    <Sim title="Elect a leader" lead="Five machines share one log. Switch off the leader, let time pass, and see who takes over. Can you make the group forget something it confirmed?">
      <div class="copies raft">{s.nodes.map((n, i) => (
        <button type="button" aria-pressed={!n.up} class={!n.up ? 'dead' : s.leader === i ? 'both' : ''} onClick={() => { const t = raftFlip(s, i); set(t); say(n.up ? (s.leader === i ? `The leader is gone. Nobody can write until a new one is elected.` : `${names(i)} is off. It will miss new entries.`) : `${names(i)} is back, but its log may be behind. Let time pass.`); }}>
          <b>{i + 1}</b><small>{!n.up ? 'off' : s.leader === i ? 'leader' : 'follower'}</small>
          <span class="entries">{n.log.slice(-6).map((t, k) => { const at = Math.max(0, n.log.length - 6) + k; return <i class={at < s.committed ? '' : 'maybe'}>{t}</i>; })}</span>
        </button>))}
      </div>
      <div class="ctl">
        <button type="button" class="btn" disabled={s.leader === null} onClick={() => { const t = raftWrite(s); set(t); say(t.committed > s.committed ? `Copied to ${up} of 5. That is a majority, so the entry is confirmed for good.` : `Copied to only ${up} of 5. The leader must not confirm it yet.`); }}>Write an entry</button>
        <button type="button" class="btn quiet" onClick={() => { const t = raftTick(s); set(t); say(s.leader === null ? (t.leader === null ? `Only ${up} are alive, and a win needs 3 votes. The group waits instead of guessing.` : `Term ${t.term} begins. ${names(t.leader)} has the newest log and wins with ${up} votes.`) : 'The leader brought everyone alive up to date.'); }}>Let time pass</button>
        <button type="button" class="btn quiet" onClick={() => { set(raftStart()); say('Back to the beginning.'); }}>Start again</button>
      </div>
      <div class="stats"><Stat v={s.term} l="current term" /><Stat v={`${up} of 5`} l="alive, 3 needed" /><Stat v={s.committed} l="entries confirmed" /></div>
      <p class="say" aria-live="polite">{msg}</p>
      <p class="hint">Each small square is a log entry with its term number. Dashed squares are not confirmed yet.</p>
    </Sim>
  );
}

const WORDS = ['apple', 'pear', 'plum', 'fig', 'kiwi', 'lemon', 'mango', 'grape', 'melon', 'cherry', 'peach', 'lime'];
export function Bloom() {
  const [n, setN] = useState(3), [ask, setAsk] = useState('mango');
  const on = new Set(WORDS.slice(0, n).flatMap(bloomBits)), bits = bloomBits(ask), maybe = bits.every((b) => on.has(b)), added = WORDS.indexOf(ask) < n;
  return (
    <Sim title="Definitely not, or maybe" lead="Each word lights three of 32 lamps. To check a word, look at its three lamps. The words themselves are never stored.">
      <div class="ctl"><Range label="Words added" value={n} min={0} max={10} show={n ? WORDS.slice(0, n).join(', ') : 'none'} on={setN} /></div>
      <div class="lamps" role="img" aria-label={`${on.size} of 32 lamps are lit`}>{Array.from({ length: 32 }, (_, i) => <i class={`${on.has(i) ? 'on' : ''} ${bits.includes(i) ? 'look' : ''}`} />)}</div>
      <div class="keys names" role="group" aria-label="Check a word">{WORDS.map((w) => <button type="button" aria-pressed={w === ask} onClick={() => setAsk(w)}>{w}</button>)}</div>
      <p class={`say ${maybe && !added ? 'bad' : 'good'}`} aria-live="polite">{!maybe ? `At least one lamp for “${ask}” is dark, so it was definitely never added.` : added ? `All lamps for “${ask}” are lit, so the answer is maybe. It really was added.` : `All lamps for “${ask}” are lit, so the answer is maybe. But it was never added! Other words lit those lamps. This is a false positive.`}</p>
      <div class="stats"><Stat v={`${on.size} of 32`} l="lamps lit" /><Stat v={`${Math.round((on.size / 32) ** 3 * 100)}%`} l="chance that a new word gets a wrong “maybe”" /></div>
    </Sim>
  );
}
