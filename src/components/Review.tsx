import { useEffect, useState } from 'preact/hooks';
import { dueLessons, reviewed } from '../lib/path.ts';
import { read, setReview } from '../lib/progress.ts';
import { bank, oneFrom, type Question } from './ask.ts';

const MOST = 10;
const days = (at: number) => { const d = Math.ceil((at - Date.now()) / 864e5); return d <= 1 ? 'tomorrow' : `in ${d} days`; };
/** Brings finished lessons back just before they would be forgotten, one question each. */
export default function Review() {
  const [state, setState] = useState<{ due: string[]; next: number | null; finished: number } | null>(null), [q, setQ] = useState<Question | null>(null), [pick, setPick] = useState<string | null>(null), [count, setCount] = useState(0), [failed, setFailed] = useState(false);
  const look = () => { const p = read(), r = dueLessons(p.done, p.review ?? {}, Date.now()); setState({ ...r, finished: Object.keys(p.done).length }); return r.due; };
  useEffect(() => { look(); }, []);
  const next = async () => {
    setPick(null); setFailed(false);
    const due = look();
    if (!due.length || count >= MOST) { setQ(null); return; }
    try { const rows = await bank(), row = rows.find((r) => r.id === due[0]); setQ(row ? oneFrom(row) : null); } catch { setFailed(true); }
  };
  const answer = (o: string) => { if (pick || !q) return; setPick(o); setCount(count + 1); setReview(q.id, reviewed(read().review?.[q.id], o === q.right, Date.now())); };
  if (!state) return <section class="sim review"><p>Looking at what you have finished …</p></section>;
  if (q) return (
    <section class="sim review">
      <p class="lead">{q.title}</p>
      <h3>{q.q}</h3>
      <div class="quiz">{q.options.map((o) => <button type="button" class={`opt ${pick ? (o === q.right ? 'right' : o === pick ? 'wrong' : '') : ''}`} disabled={!!pick} onClick={() => answer(o)}>{o}</button>)}</div>
      <div role="status">{pick && <p><b>{pick === q.right ? 'Yes.' : 'Not quite.'}</b> {q.why} {pick === q.right ? 'You will see this lesson again later.' : <>It comes back tomorrow. <a href={`/learn/${q.id}`}>Read the lesson again</a></>}</p>}</div>
      {pick && <div class="tries"><button type="button" class="btn" onClick={next}>Go on</button></div>}
    </section>
  );
  return (
    <section class="sim review">
      {failed && <p role="alert">The questions could not be loaded. Check your connection and try again.</p>}
      {!state.finished ? <p>Nothing here yet. When you mark a lesson as finished, it comes back after 2 days, then after a week, three weeks, two months and half a year. <a href="/learn/foundations/what-is-system-design">Begin with the first lesson</a></p>
        : count >= MOST ? <p><b>Enough for today.</b> Ten questions are plenty. {state.due.length ? `${state.due.length} more are waiting for tomorrow.` : ''}</p>
        : state.due.length ? <><p><b>{state.due.length === 1 ? 'One lesson wants' : `${state.due.length} lessons want`} to be remembered today.</b> One question each, at most ten a day.</p><button type="button" class="btn" onClick={next}>Start today’s review</button></>
        : <p><b>Nothing is due today.</b> The next lesson comes back {days(state.next!)}. A good moment to learn something new.</p>}
    </section>
  );
}
