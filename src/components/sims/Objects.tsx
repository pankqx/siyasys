import { useMemo, useState } from 'preact/hooks';
import { FLOORS, freshRace, freshVend, LIFT_RULES, raceStep, raceSteps, runLifts, vend } from '../../lib/models.ts';
import { Range, Seg, Sim, Stat, useTick } from './ui.tsx';

const LOCKS = ['Without a lock', 'With a lock'] as const;
export function RaceBox() {
  const [mode, setMode] = useState<(typeof LOCKS)[number]>('Without a lock'), [r, setR] = useState(freshRace);
  const locked = mode === 'With a lock', steps = raceSteps(locked), done = r.threads.every((t) => t.step === steps.length);
  const go = (who: 0 | 1) => setR(raceStep(r, who, locked));
  return (
    <Sim title="Two people, one shopping list" lead="The list says 6 eggs. Ana and Ben each want to add one, so it should end at 8. You decide who takes the next step. Try to make them lose an egg.">
      <Seg label="Protection" value={mode} options={LOCKS} on={(m) => { setMode(m); setR(freshRace()); }} />
      <div class="racers">
        {(['Ana', 'Ben'] as const).map((name, i) => { const t = r.threads[i]; return (
          <div class={r.holder === i ? 'holds' : ''} style={{ order: i * 2 }}>
            <h4>{name}</h4><ol>{steps.map((s, n) => <li class={n < t.step ? 'past' : n === t.step ? 'on' : ''}>{s}</li>)}</ol>
            <p>In mind: <b>{t.seen ?? '–'}</b></p>
            <button type="button" class="btn" disabled={t.step === steps.length} onClick={() => go(i as 0 | 1)}>{name}’s next step</button>
          </div>); })}
        <div class="list"><span>Eggs</span><b>{r.value}</b>{locked && <span>{r.holder === null ? 'unlocked' : `locked by ${r.holder ? 'Ben' : 'Ana'}`}</span>}</div>
      </div>
      <p class="say" aria-live="polite">{done ? (r.value === 8 ? (locked ? '8. With a lock, no order of clicks can lose an egg. Try as hard as you like.' : '8, this time. One was finished before the other began. Now try it so that both read first.') : '7. One egg is lost, and neither of them made a mistake. Between reading and writing, the other one was there.') : r.log.length ? `${r.log[r.log.length - 1]}.` : 'Nobody has done anything yet.'}</p>
      <div class="tries"><button type="button" class="btn quiet" onClick={() => setR(freshRace())}>Start again</button></div>
    </Sim>
  );
}

const BUTTONS = [['coin 100', 'Insert 100'], ['coin 50', 'Insert 50'], ['water', 'Water, 130'], ['cancel', 'Cancel'], ['technician', 'Technician’s key']] as const;
const ARROWS = [['Waiting', 'Paying', 'a coin'], ['Paying', 'Paying', 'another coin'], ['Paying', 'Waiting', 'drink or cancel'], ['any', 'Out of order', 'the key']] as const;
export function Vending() {
  const [v, setV] = useState(freshVend), [way, setWay] = useState('');
  const press = (b: (typeof BUTTONS)[number][0]) => { const n = vend(v, b); setWay(n.state !== v.state || (b.startsWith('coin') && v.state !== 'Out of order') ? `${n.state === 'Out of order' ? 'any' : v.state}>${n.state}` : ''); setV(n); };
  return (
    <Sim title="One machine, three states" lead="Press every button in every state. The same button does something different each time, and sometimes nothing at all.">
      <div class="states">{(['Waiting', 'Paying', 'Out of order'] as const).map((s) => <div class={v.state === s ? 'on' : ''} aria-current={v.state === s ? 'step' : undefined}>{s}</div>)}</div>
      <ul class="arrows">{ARROWS.map(([a, b, why]) => <li class={way === `${a}>${b}` ? 'on' : ''}>{a} → {b}: {why}</li>)}</ul>
      <div class="tries">{BUTTONS.map(([b, label]) => <button type="button" class={b === 'technician' ? 'btn quiet' : 'btn'} onClick={() => press(b)}>{label}</button>)}</div>
      <div class="stats"><Stat v={v.credit} l="credit" /><Stat v={v.count} l="bottles left" /></div>
      <p class="say" aria-live="polite">{v.says}</p>
    </Sim>
  );
}

const W = 520, H = 28;
export function Lifts() {
  const [rule, setRule] = useState<(typeof LIFT_RULES)[number]>('Nearest'), [busy, setBusy] = useState(45), [t, setT] = useState(0), [on, setOn] = useState(false);
  const runs = useMemo(() => LIFT_RULES.map((r) => runLifts(r, busy)), [busy]), frames = runs[LIFT_RULES.indexOf(rule)], f = frames[t], end = t === frames.length - 1;
  useTick(on && !end, 260, () => setT((x) => Math.min(x + 1, frames.length - 1)));
  const y = (floor: number) => 40 + (FLOORS - 1 - floor) * H, last = (i: number) => runs[i][runs[i].length - 1].wait;
  return (
    <Sim title="Which lift should come?" lead="A house with ten floors and three lifts. Watch the people waiting on the left. Then change the rule: exactly the same people arrive at the same moments.">
      <Seg label="Rule" value={rule} options={LIFT_RULES} on={setRule} />
      <div class="ctl"><Range label="How busy" value={busy} min={10} max={80} step={5} show={`${busy} people in 100 ticks`} on={(v) => { setBusy(v); setT(0); }} /></div>
      <svg class="lifts" viewBox={`0 0 ${W} ${FLOORS * H + 52}`} role="img" aria-label={`Lifts are on floors ${f.at.join(', ')}. ${f.waiting.reduce((a, b) => a + b, 0)} people are waiting.`}>
        <path class="roof" d={`M8 40L${W / 2} 4L${W - 8} 40Z`} /><rect class="house" x="20" y="40" width={W - 40} height={FLOORS * H} />
        {Array.from({ length: FLOORS }, (_, i) => <g><path class="floor" d={`M20 ${y(i) + H}H${W - 20}`} /><text x="32" y={y(i) + 20}>{i}</text>{Array.from({ length: Math.min(f.waiting[i], 9) }, (_, n) => <circle class="who" cx={64 + n * 15} cy={y(i) + 16} r="6" />)}</g>)}
        {f.at.map((at, i) => { const x = 240 + i * 90; return <g>
          <rect class="shaft" x={x - 4} y="40" width="58" height={FLOORS * H} />
          <g class="car" style={{ transform: `translateY(${y(at)}px)` }}><rect class={f.open[i] ? 'open' : ''} x={x} y="2" width="50" height={H - 4} rx="4" /><text x={x + 25} y="19" text-anchor="middle">{f.riding[i] || ''}</text></g>
        </g>; })}
      </svg>
      <div class="tries"><button type="button" class="btn" onClick={() => { if (end) setT(0); setOn(end || !on); }}>{end ? 'Play again' : on ? 'Pause' : 'Play'}</button><button type="button" class="btn quiet" onClick={() => setT(frames.length - 1)}>Jump to the end</button></div>
      <div class="stats"><Stat v={f.served} l="people picked up" /><Stat v={f.wait.toFixed(1)} l="ticks of waiting on average" /><Stat v={`${t + 1} of ${frames.length}`} l="ticks passed" /></div>
      <p class="say" aria-live="polite">{end ? `Over the whole run, people waited ${last(0).toFixed(1)} ticks with “Nearest” and ${last(1).toFixed(1)} with “On the way”. ${Math.abs(last(0) - last(1)) < 0.35 ? 'Here, the rule hardly matters. Try a busier house.' : last(1) < last(0) ? 'Thinking about the direction pays off.' : 'Here, the simple rule wins. No rule is best on every day, and that is why it can be exchanged.'}` : rule === 'Nearest' ? 'The closest lift comes, even if it is just driving away.' : 'A lift that passes by anyway is preferred. Others first count their detour.'}</p>
    </Sim>
  );
}
