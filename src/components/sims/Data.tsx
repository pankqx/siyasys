import { useState } from 'preact/hooks';
import { big, LEVELS, play, quorum, scanCost, SHARD_KEYS, STORIES, type ShardKeyName } from '../../lib/models.ts';
import { Range, Seg, Sim, Stat } from './ui.tsx';

const ms = (n: number) => (n < 1000 ? `${+n.toFixed(1)} ms` : n < 60000 ? `${(n / 1000).toFixed(1)} s` : `${(n / 60000).toFixed(1)} min`);

export function IndexTree() {
  const [want, setWant] = useState(38), [log, setLog] = useState(6);
  const rows = Math.round(10 ** log), c = scanCost(rows), branch = Math.floor((want - 1) / 16), leaf = Math.floor((want - 1) / 4);
  return (
    <Sim title="Find it in three steps" lead="These 64 keys are sorted into a small tree. Choose one and follow the path. Each box is one page read from disk.">
      <div class="ctl"><Range label="Find key" value={want} min={1} max={64} on={setWant} /></div>
      <div class="tree" role="img" aria-label={`Key ${want} is found by reading the root, branch ${branch + 1} and leaf ${leaf + 1}`}>
        <div><span class="on">1 to 64</span></div>
        <div>{[0, 1, 2, 3].map((b) => <span class={b === branch ? 'on' : ''}>{b * 16 + 1} to {b * 16 + 16}</span>)}</div>
        <div class="leaves">{Array.from({ length: 16 }, (_, l) => <span class={l === leaf ? 'on' : ''}>{l === leaf ? [1, 2, 3, 4].map((k) => { const v = l * 4 + k; return v === want ? <b>{v}</b> : <i>{v}</i>; }) : ''}</span>)}</div>
      </div>
      <p class="say">Three pages read, and the other 18 were never touched. Real index pages hold hundreds of keys instead of four, so a tree this tall covers millions of rows.</p>
      <div class="ctl"><Range label="Now imagine a table of this many rows" value={log} min={3} max={9} step={0.1} show={big(rows)} on={setLog} /></div>
      <div class="stats"><Stat v={big(c.scan)} l="pages read with no index" /><Stat v={c.index} l="pages read with an index" /><Stat v={ms(c.scan * 0.1)} l="with no index, at 0.1 ms a page" /><Stat v={ms(c.index * 0.1)} l="with an index" /></div>
    </Sim>
  );
}

export function Isolation() {
  const [story, setStory] = useState<(typeof STORIES)[number]>('Lost update'), [level, setLevel] = useState<(typeof LEVELS)[number]>('Read committed'), [n, setN] = useState(1);
  const r = play(story, level), done = n >= r.steps.length;
  return (
    <Sim title="Two people, one database" lead="Step through two transactions that overlap. Then choose a stricter level and see whether the problem survives.">
      <Seg label="Problem" value={story} options={STORIES} on={(v) => { setStory(v); setN(1); }} />
      <div style="height:8px" />
      <Seg label="Isolation level" value={level} options={LEVELS} on={(v) => { setLevel(v); setN(1); }} />
      <div class="duo"><b>Transaction A</b><b>Transaction B</b>{r.steps.map((s, i) => <p class={`${s.who} ${s.bad ? 'bad' : ''}`} style={{ visibility: i < n ? 'visible' : 'hidden' }}>{s.text}</p>)}</div>
      <p class={`say ${done ? (r.broken ? 'bad' : 'good') : ''}`} aria-live="polite">{done ? r.end : 'Time runs downwards. Press Next to continue.'}</p>
      <div class="ctl"><button type="button" class="btn" disabled={done} onClick={() => setN(n + 1)}>Next</button><button type="button" class="btn quiet" onClick={() => setN(1)}>Start again</button></div>
    </Sim>
  );
}

export function Quorum() {
  const [up, setUp] = useState([true, true, true, true, true]), [w, setW] = useState(2), [r, setR] = useState(2);
  const q = quorum(up, w, r), bad = !q.wrote || !q.read || !q.fresh;
  return (
    <Sim title="Do the two groups overlap?" lead="Five copies of one value. A write must reach W of them, and a read asks R. Tap a copy to break it.">
      <div class="ctl"><Range label="W, copies that must confirm a write" value={w} min={1} max={5} on={setW} /><Range label="R, copies a read must ask" value={r} min={1} max={5} on={setR} /></div>
      <div class="copies">{up.map((u, i) => {
        const wr = q.wrote?.includes(i), rd = q.read?.includes(i);
        return <button type="button" aria-pressed={!u} class={!u ? 'dead' : wr && rd ? 'both' : ''} onClick={() => setUp(up.map((x, k) => (k === i ? !x : x)))}><b>{!u ? 'broken' : wr ? 'new' : 'old'}</b><small>{!u ? 'tap to repair' : [wr && 'written', rd && 'asked'].filter(Boolean).join(' and ') || 'not involved'}</small></button>;
      })}</div>
      <p class={`say ${bad ? 'bad' : 'good'}`} aria-live="polite">{!q.wrote ? `Only ${up.filter(Boolean).length} copies are alive, so a write that needs ${w} is refused.` : !q.read ? `Only ${up.filter(Boolean).length} copies are alive, so a read that needs ${r} is refused.` : q.fresh ? `The read is sure to meet a copy with the new value.${w + r > 5 ? ` ${w} + ${r} is more than 5, so the groups must overlap.` : ' That is only because so few copies are left. With all five alive, it could miss.'}` : `The read can miss the new value completely. ${w} + ${r} is not more than 5, so the groups can avoid each other.`}</p>
      <p class="hint">This shows the unluckiest choice of copies, because that is what you must design for.</p>
    </Sim>
  );
}

export function ShardKey() {
  const [k, set] = useState<ShardKeyName>('Customer'), s = SHARD_KEYS[k];
  return (
    <Sim title="Choose the key, choose your future" lead="An online shop splits its orders over four machines. Pick what decides where each order goes.">
      <Seg label="Split by" value={k} options={Object.keys(SHARD_KEYS) as ShardKeyName[]} on={set} />
      <div class="falls shards">{s.load.map((v, i) => <div><span>Shard {i + 1}</span><div class="lane"><i style={{ width: `${v}%`, background: v > 40 ? 'var(--go)' : 'var(--yes)' }} /></div><b>{v}%</b></div>)}</div>
      <div class="stats"><Stat v={`${s.one} of 4`} l="shards asked for one customer’s orders" /><Stat v={`${s.day} of 4`} l="shards asked for one day’s orders" /><Stat v={`${(100 / Math.max(...s.load)).toFixed(1)}×`} l="the write capacity of a single machine" /></div>
      <p class="say" aria-live="polite">{s.say}</p>
    </Sim>
  );
}
