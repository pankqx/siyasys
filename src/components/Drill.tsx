import { useEffect, useState } from 'preact/hooks';
import { read, setKnown } from '../lib/progress.ts';

export type Card = { id: string; title: string; ask: string; say: string };
/** One interview question at a time. Questions that were missed come back sooner than those that were known. */
export default function Drill({ cards }: { cards: Card[] }) {
  const [known, setK] = useState<Record<string, number>>({}), [now, setNow] = useState(cards[0]), [open, setOpen] = useState(false);
  const pick = (k: Record<string, number>, but?: string) => {
    const rest = cards.filter((c) => c.id !== but), fresh = rest.filter((c) => !k[c.id]);
    const from = fresh.length ? fresh : [...rest].sort((a, b) => k[a.id] - k[b.id]).slice(0, 12);
    return from[Math.floor(Math.random() * from.length)];
  };
  useEffect(() => { const k = read().known ?? {}; setK(k); setNow(pick(k)); }, []);
  const go = (on: boolean) => { setKnown(now.id, on); const k = read().known ?? {}; setK(k); setNow(pick(k, now.id)); setOpen(false); };
  const n = cards.filter((c) => known[c.id]).length;
  return (
    <section class="sim drill">
      <p class="lead">You can answer {n} of {cards.length} without looking.</p>
      <div class="track" aria-hidden="true"><i style={{ width: `${(n / cards.length) * 100}%` }} /></div>
      <h3 aria-live="polite">{now.ask}</h3>
      {open ? <p>{now.say} <a href={`/learn/${now.id}`}>Lesson: {now.title}</a></p> : <p class="lead">Say your answer aloud, in about a minute, as if somebody were sitting opposite you.</p>}
      <div class="tries">{open
        ? <><button type="button" class="btn" onClick={() => go(true)}>I had the main points</button><button type="button" class="btn quiet" onClick={() => go(false)}>Ask me again later</button></>
        : <><button type="button" class="btn" onClick={() => setOpen(true)}>Show a strong answer</button><button type="button" class="btn quiet" onClick={() => setNow(pick(known, now.id))}>Another question</button></>}</div>
    </section>
  );
}
