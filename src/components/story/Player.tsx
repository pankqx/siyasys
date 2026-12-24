import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { cameras, picture, stay, type Ask, type Shot, type Stop } from '../../lib/shots.ts';
import { hash } from '../../lib/models.ts';
import { setSeen } from '../../lib/progress.ts';
import Stage, { Figures, Steps } from './Stage.tsx';
import './story.css';

export const mixed = <T extends { q: string } | string>(key: T, options: [string, string][]) => options.map(([t, why], i) => ({ t, why, ok: i === 0, k: hash((typeof key === 'string' ? key : key.q) + t) })).sort((a, b) => a.k - b.k);

export function Guess({ ask, done }: { ask: Ask; done?: (first: boolean) => void }) {
  const [tried, set] = useState<string[]>([]), all = useMemo(() => mixed(ask, ask.options), [ask]), found = all.some((o) => o.ok && tried.includes(o.t)), last = all.find((o) => o.t === tried.at(-1));
  return (
    <div class="quiz guess">
      <p class="q">{ask.q}</p>
      {all.map((o) => <button key={o.t} type="button" class={`opt ${tried.includes(o.t) ? (o.ok ? 'right' : 'wrong') : ''}`} disabled={found || tried.includes(o.t)} onClick={() => { set([...tried, o.t]); if (o.ok) done?.(!tried.length); }}>{o.t}</button>)}
      <div role="status">{last && <p class={`why ${last.ok ? '' : 'miss'}`}><b>{last.ok ? 'Yes.' : 'Not this one.'}</b> {last.why}</p>}</div>
    </div>
  );
}

/** Plays a story: one picture, a few sentences and live figures for each step. `here` is for a story inside another page: it leaves the address and the arrow keys alone. */
export default function Player({ id, map, shots, names, here = false }: { id: string; map: string; shots: (Shot | Stop)[]; names?: string[]; here?: boolean }) {
  const [i, setI] = useState(0), [auto, setAuto] = useState(false), [still, setStill] = useState(false);
  const pics = useMemo(() => shots.map((s) => picture(map, s.show)), [shots]), views = useMemo(() => cameras(pics), [pics]);
  const s = shots[i], end = i === shots.length - 1, grown = 'add' in s ? s : null;
  const at = useRef(0); at.current = i; // so that quick key presses are not lost between two renders
  const go = (n: number) => {
    const to = Math.max(0, Math.min(shots.length - 1, n));
    at.current = to; setI(to); if (!here) history.replaceState(null, '', to ? `#${to + 1}` : location.pathname);
    if (to === shots.length - 1) { setSeen(id); setAuto(false); }
  };
  useEffect(() => { if (here) return; const n = parseInt(location.hash.slice(1)); if (n > 1 && n <= shots.length) setI(n - 1); }, []);
  useEffect(() => {
    if (!auto || still) return;
    if (s.ask) { setAuto(false); return; }
    const t = setTimeout(() => go(i + 1), stay(s) * 1000); return () => clearTimeout(t);
  }, [auto, i, still]);
  useEffect(() => {
    if (here) return;
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test((e.target as Element).tagName)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); setAuto(false); go(at.current + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); setAuto(false); go(at.current - 1); }
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);
  return (
    <section class={`story ${grown ? 'growing' : ''}`} aria-label="Step by step">
      <div class="scene">
        <Stage pic={pics[i]} view={views[i]} still={still} alt={`${s.title}. ${s.text}`} />
      </div>
      <div class="drive">
        <button type="button" class="btn quiet" disabled={!i} onClick={() => { setAuto(false); go(i - 1); }}>Back</button>
        <div class="bar-steps" role="group" aria-label="Steps">{shots.map((x, n) => <button key={n} type="button" class={n < i ? 'past' : ''} aria-current={n === i ? 'step' : undefined} aria-label={`${names?.[n] ?? `Step ${n + 1}`}: ${x.title}`} onClick={() => { setAuto(false); go(n); }}><i class={n === i && auto && !still ? 'run' : ''} style={n === i && auto ? `animation-duration:${stay(s)}s` : undefined} />{names && <span>{names[n]}</span>}</button>)}</div>
        {end ? <button type="button" class="btn" onClick={() => go(0)}>Start again</button> : <button type="button" class="btn" onClick={() => { setAuto(false); go(i + 1); }}>Next</button>}
      </div>
      <div class="tell">
        <div aria-live="polite"><div key={i} class="words">
          <p class="where">{names ? `Stage ${i + 1} of ${shots.length}, ${names[i]}` : `Step ${i + 1} of ${shots.length}`}</p>
          <h2>{s.title}</h2>
          <p>{s.text}</p>
          <Steps pic={pics[i]} />
        </div></div>
        {s.ask && <Guess key={i} ask={s.ask} />}
        <Figures figs={s.figs} />
        <div class="extra">
          {!end && <button type="button" onClick={() => { setStill(false); setAuto(!auto); }}>{auto ? 'Stop playing' : 'Play by itself'}</button>}
          <button type="button" onClick={() => setStill(!still)}>{still ? 'Move the picture again' : 'Hold the picture still'}</button>
          {!here && <span class="hint">The arrow keys work too.</span>}
        </div>
      </div>
      {grown && <div class="plan3" key={`p${i}`}>
        <div><h3>{i ? 'Add now' : 'Start with'}</h3><dl>{grown.add.map(([a, b]) => <><dt>{a}</dt><dd>{b}</dd></>)}</dl></div>
        <div class="no"><h3>You do not need yet</h3><ul>{grown.skip.map((x) => <li>{x}</li>)}</ul></div>
        <div class="soon"><h3>What will hurt next</h3><p>{grown.next}</p></div>
      </div>}
    </section>
  );
}
