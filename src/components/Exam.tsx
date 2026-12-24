import { useEffect, useRef, useState } from 'preact/hooks';
import { read, setExam } from '../lib/progress.ts';
import { bank, draw, type Question } from './ask.ts';

/** The test at the end of a level: questions from all its lessons, and answers only at the end. */
export default function Exam(p: { level: string; ids: string[]; questions: number; pass: number }) {
  const [list, setList] = useState<Question[] | null>(null), [picks, setPicks] = useState<Record<number, string>>({}), [at, setAt] = useState(0), [end, setEnd] = useState(false), [failed, setFailed] = useState(false);
  const [best, setBest] = useState<{ score: number; of: number } | undefined>(), top = useRef<HTMLElement>(null);
  useEffect(() => setBest(read().exams?.[p.level]), []);
  const start = async () => {
    setFailed(false);
    try { const rows = await bank(); setList(draw(rows.filter((r) => p.ids.includes(r.id)), p.questions)); setPicks({}); setAt(0); setEnd(false); } catch { setFailed(true); }
  };
  const score = list ? list.filter((q, i) => picks[i] === q.right).length : 0;
  const finish = () => { setEnd(true); setExam(p.level, score, list!.length); setBest(read().exams?.[p.level]); top.current?.scrollIntoView({ block: 'start' }); };
  if (!list) return (
    <section class="sim exam" ref={top}>
      <p>{p.questions} questions from all lessons of this level, a new mix each time. You see the answers only at the end. {p.pass} right answers are enough.</p>
      {best && <p><b>Your best result: {best.score} of {best.of}{best.score >= p.pass ? ', passed.' : '.'}</b></p>}
      {failed && <p role="alert">The questions could not be loaded. Check your connection and try again.</p>}
      <button type="button" class="btn" onClick={start}>{best ? 'Take it again' : 'Start the test'}</button>
    </section>
  );
  if (end) {
    const wrong = list.map((q, i) => ({ q, mine: picks[i] })).filter((x) => x.mine !== x.q.right);
    return (
      <section class="sim exam" ref={top}>
        <h3>{score} of {list.length}. {score >= p.pass ? 'Passed.' : 'Not yet.'}</h3>
        <p>{score === list.length ? 'Every single one. Go on to the next level.' : score >= p.pass ? 'This level is yours. Have a look at what you missed, and then go on.' : 'That is useful, because now you know exactly where to look. Read these lessons again, and come back in a few days.'}</p>
        {wrong.length > 0 && <ol class="missed">{wrong.map(({ q, mine }) => <li><b>{q.q}</b><p>You said: {mine}</p><p>Better: {q.right}. {q.why}</p><p><a href={`/learn/${q.id}`}>{q.title}</a></p></li>)}</ol>}
        <button type="button" class="btn" onClick={start}>New questions</button>
      </section>
    );
  }
  const q = list[at];
  return (
    <section class="sim exam" ref={top}>
      <p class="lead">Question {at + 1} of {list.length}</p>
      <div class="track" aria-hidden="true"><i style={{ width: `${(at / list.length) * 100}%` }} /></div>
      <fieldset key={at}><legend>{q.q}</legend>{q.options.map((o) => <label class="choice"><input type="radio" name="answer" checked={picks[at] === o} onChange={() => setPicks({ ...picks, [at]: o })} /><span>{o}</span></label>)}</fieldset>
      <div class="tries">
        {at > 0 && <button type="button" class="btn quiet" onClick={() => setAt(at - 1)}>Back</button>}
        {at < list.length - 1 ? <button type="button" class="btn" disabled={!picks[at]} onClick={() => setAt(at + 1)}>Next</button> : <button type="button" class="btn" disabled={!picks[at]} onClick={finish}>Finish the test</button>}
      </div>
    </section>
  );
}
