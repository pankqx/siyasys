import { useState } from 'preact/hooks';
import { setQuiz } from '../lib/progress.ts';
export type Item = { q: string; options: string[]; right: number; why: string };
export default function Quiz({ id, items }: { id: string; items: Item[] }) {
  const [picks, set] = useState<Record<number, number>>({});
  const n = Object.keys(picks).length, score = items.filter((x, i) => picks[i] === x.right).length;
  const pick = (i: number, k: number) => {
    const next = { ...picks, [i]: k }; set(next);
    if (Object.keys(next).length === items.length) setQuiz(id, items.filter((x, j) => next[j] === x.right).length, items.length);
  };
  return (
    <section class="quiz" id="quiz">
      <h2>Check yourself</h2>
      {items.map((x, i) => (
        <fieldset>
          <legend>{x.q}</legend>
          {x.options.map((o, k) => <button type="button" class={`opt ${i in picks ? (k === x.right ? 'right' : k === picks[i] ? 'wrong' : '') : ''}`} disabled={i in picks} onClick={() => pick(i, k)}>{o}</button>)}
          <div role="status">{i in picks && <p class={`why ${picks[i] === x.right ? '' : 'miss'}`}><b>{picks[i] === x.right ? 'Yes.' : 'Not quite.'}</b> {x.why}</p>}</div>
        </fieldset>
      ))}
      {n === items.length && <p style="margin-top:1.4em;font-weight:650">You got {score} of {items.length}. {score === items.length ? 'You have it.' : 'Read the notes above, then try again.'} <button type="button" class="btn quiet" style="margin-left:10px" onClick={() => set({})}>Try again</button></p>}
    </section>
  );
}
