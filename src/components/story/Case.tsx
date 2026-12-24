import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Trouble } from '../../lib/cases.ts';
import { cameras, picture } from '../../lib/shots.ts';
import { hash } from '../../lib/models.ts';
import { setSeen } from '../../lib/progress.ts';
import { Guess } from './Player.tsx';
import Stage, { Figures, Steps } from './Stage.tsx';
import './story.css';

/** A system in trouble: find the part that is the cause, choose the first repair, and see what it does. */
export default function Case({ c }: { c: Trouble }) {
  const [tried, setTried] = useState<string[]>([]), [fixed, setFixed] = useState(false), [points, setPoints] = useState(0), [run, setRun] = useState(0);
  const pics = useMemo(() => [picture(c.map, c.sick.show), picture(c.map, c.well.show)], [c]), views = useMemo(() => cameras(pics), [pics]);
  const order = useMemo(() => Object.keys(c.parts).sort((a, b) => hash(c.slug + a) - hash(c.slug + b)), [c]);
  const found = tried.includes(c.cause), last = tried.at(-1), n = fixed ? 1 : 0;
  const pick = useCallback((id: string) => setTried((t) => { if (t.includes(id) || t.includes(c.cause) || !(id in c.parts)) return t; if (id === c.cause && !t.length) setPoints(1); return [...t, id]; }), [c]);
  const repair = (first: boolean) => { const p = points + (first ? 1 : 0); setPoints(p); setFixed(true); setSeen(`fix/${c.slug}`, p + 1); };
  const top = useRef<HTMLElement>(null);
  // The repair happens in the picture, so bring it back into view.
  useEffect(() => { if (fixed && top.current!.getBoundingClientRect().top < 60) top.current!.scrollIntoView({ behavior: 'smooth' }); }, [fixed]);
  const again = () => { setTried([]); setFixed(false); setPoints(0); setRun(run + 1); };
  return (
    <section ref={top} class="story case" aria-label="The case">
      <div class="scene"><Stage pic={pics[n]} view={views[n]} alt={n ? c.well.text : `${c.report} ${c.sick.text}`} pick={found ? undefined : pick} chosen={fixed ? undefined : Object.fromEntries(tried.map((t) => [t, t === c.cause ? 'right' as const : 'wrong' as const]))} /></div>
      <div class="tell" key={run}>
        <div class="words">
          <p class="where">{fixed ? 'Repaired' : found ? 'Second question: the repair' : 'First question: the cause'}</p>
          {!fixed && <><blockquote>{c.report}</blockquote><p>{c.sick.text}</p></>}
          {fixed && <><h2>{points === 2 ? 'Right both times' : points === 1 ? 'Solved, with one detour' : 'Solved. Now you know where to look'}</h2><p aria-live="polite">{c.well.text}</p></>}
          <Steps pic={pics[n]} />
        </div>
        <Figures figs={fixed ? c.well.figs : c.sick.figs} />
        {!fixed && <div class="quiz guess">
          <p class="q">Which part is the real cause? Click it in the picture, or choose it here.</p>
          <div class="parts">{order.map((id) => <button key={id} type="button" class={`opt ${tried.includes(id) ? (id === c.cause ? 'right' : 'wrong') : ''}`} disabled={found || tried.includes(id)} onClick={() => pick(id)}>{pics[0].names[id]}</button>)}</div>
          <div role="status">{last && <p class={`why ${found ? '' : 'miss'}`}><b>{found ? 'Yes.' : 'Not this one.'}</b> {c.parts[last]}</p>}</div>
        </div>}
        {fixed && <div class="lesson"><h3>Take this with you</h3><p>{c.rule}</p><p class="acts"><button type="button" class="btn quiet" onClick={again}>Try this case again</button></p></div>}
        {found && <Guess ask={{ q: 'What do you do first?', options: c.repairs }} done={repair} />}
      </div>
    </section>
  );
}
