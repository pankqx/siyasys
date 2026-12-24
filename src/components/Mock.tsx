import { useEffect, useState } from 'preact/hooks';
import type { Mock as Task } from '../lib/interview.ts';
import { CLASS_PHASES, classPhaseAt, PHASES, phaseAt } from '../lib/models.ts';
import { addMock, read } from '../lib/progress.ts';

/** A 45-minute interview against the clock: the task, answers to your questions, follow-ups, and an honest look back. */
export default function Mock({ tasks }: { tasks: Task[] }) {
  const [i, setI] = useState(0), [began, setBegan] = useState<number | null>(null), [now, setNow] = useState(0), [done, setDone] = useState(false);
  const [good, setGood] = useState<string[]>([]), [saved, setSaved] = useState(false), [past, setPast] = useState<Record<string, string>>({});
  const t = tasks[i], seconds = began ? Math.max(0, Math.floor((now - began) / 1000)) : 0, steps = t.classes ? CLASS_PHASES : PHASES, phase = (t.classes ? classPhaseAt : phaseAt)(seconds / 60), left = 45 * 60 - seconds;
  const scores = () => setPast(Object.fromEntries((read().mocks ?? []).map((m) => [m.id, `${m.score} of ${m.of}`])));
  useEffect(scores, []);
  useEffect(() => { if (!began || done) return; const tick = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(tick); }, [began, done]);
  const start = () => { setBegan(Date.now()); setNow(Date.now()); setDone(false); setGood([]); setSaved(false); };
  const other = (n: number) => { setI(n); setBegan(null); setDone(false); setGood([]); setSaved(false); };
  const clock = `${left < 0 ? '+' : ''}${Math.floor(Math.abs(left) / 60)}:${String(Math.abs(left) % 60).padStart(2, '0')}`;
  const facts = <div class="facts"><h4>If you ask, the interviewer says</h4>{t.facts.map(([q, a]) => <details class="fold" key={t.id + q}><summary>{q}</summary><div><p>{a}</p></div></details>)}</div>;
  return (
    <section class="sim mock">
      {!began && <>
        <label class="pick"><span>Task</span><select value={i} onChange={(e) => other(+e.currentTarget.value)}>{[false, true].map((c) => <optgroup label={c ? 'Low-level design: classes and code' : 'System design'}>{tasks.map((x, n) => !!x.classes === c && <option value={n}>{x.task.replace(/^Design (the classes for |the seat booking of |the lift system of )?(an? |the )?/, '').replace(/\.$/, '').replace(/^./, (c) => c.toUpperCase())}{past[x.id] ? ` (last time ${past[x.id]})` : ''}</option>)}</optgroup>)}</select></label>
        <h3>{t.task}</h3>
        <p>Take a sheet of paper and speak aloud. The clock runs for 45 minutes and tells you which step you should be at. Do not open the lesson before.</p>
        <div class="tries"><button type="button" class="btn" onClick={start}>Start the clock</button><button type="button" class="btn quiet" onClick={() => other((i + 1 + Math.floor(Math.random() * (tasks.length - 1))) % tasks.length)}>Surprise me</button></div>
      </>}
      {began && !done && <>
        <div class="face"><b>{clock}</b><span>{left < 0 ? 'over time' : 'left'}</span></div>
        <h3>{t.task}</h3>
        <ol class="steps">{steps.map((p, n) => <li class={n === phase ? 'on' : n < phase ? 'past' : ''} aria-current={n === phase ? 'step' : undefined}><b>{p.name}</b><span>to {p.to} min</span></li>)}</ol>
        <p class="say" aria-live="polite">{steps[phase].say}</p>
        {facts}
        <div class="facts"><h4>When your sketch is finished, open one of these</h4>{t.next.map((q, n) => <details class="fold" key={t.id + n}><summary>Follow-up question {n + 1}</summary><div><p>{q}</p></div></details>)}</div>
        <div class="tries"><button type="button" class="btn" onClick={() => setDone(true)}>I have finished</button><button type="button" class="btn quiet" onClick={() => other(i)}>Stop without a result</button></div>
      </>}
      {done && <>
        <h3>Look back honestly</h3>
        <p>You took {Math.max(1, Math.round(seconds / 60))} {Math.round(seconds / 60) > 1 ? 'minutes' : 'minute'}. Tick what you really said or drew, and not what you would have known.</p>
        <div class="checks">{t.good.map((g) => <label key={g}><input type="checkbox" checked={good.includes(g)} disabled={saved} onChange={() => setGood(good.includes(g) ? good.filter((x) => x !== g) : [...good, g])} /><span>{g}</span></label>)}</div>
        {saved
          ? <p class="say" aria-live="polite">{good.length} of {t.good.length}. {good.length === t.good.length ? 'Excellent. Do it once more in a month, or let somebody else ask the questions.' : good.length >= 4 ? 'A strong conversation. Take the missing points and say each one aloud once.' : 'This is what practice is for. Read the lesson now, and try the same task again in a week.'}</p>
          : <div class="tries"><button type="button" class="btn" onClick={() => { addMock(t.id, good.length, t.good.length); setSaved(true); scores(); }}>Save my result</button></div>}
        {saved && <div class="tries"><a class="btn" href={`/learn/${t.id}`}>Compare with the lesson</a><button type="button" class="btn quiet" onClick={() => other((i + 1) % tasks.length)}>Another task</button></div>}
      </>}
    </section>
  );
}
