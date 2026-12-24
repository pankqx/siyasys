import { useState } from 'preact/hooks';
import { ALPHABETS, big, crack, lookupUser, STORES } from '../../lib/models.ts';
import { Range, Seg, Sim, Stat } from './ui.tsx';

/** Seconds in words, from "at once" to ages. */
const ages = (s: number) => {
  if (s < 1) return 'at once';
  for (const [n, w] of [[60, 'seconds'], [60, 'minutes'], [24, 'hours'], [365, 'days']] as const) { if (s < n) return `${Math.round(s)} ${w}`; s /= n; }
  return s < 1e9 ? `${big(s)} years` : 'longer than Earth exists';
};
export function Crack() {
  const [how, setHow] = useState<(typeof STORES)[number]>('Fast hash'), [abc, setAbc] = useState<keyof typeof ALPHABETS>('a to z'), [n, setN] = useState(8);
  const c = crack(how, ALPHABETS[abc], n);
  return (
    <Sim title="Your database has been stolen" lead="The thief has the password table and eight strong graphics cards. How long until a random password is guessed?">
      <Seg label="How passwords were stored" value={how} options={STORES} on={setHow} />
      <div class="ctl"><Range label="Length of the password" value={n} min={4} max={16} on={setN} /></div>
      <Seg label="Characters used" value={abc} options={Object.keys(ALPHABETS) as (keyof typeof ALPHABETS)[]} on={setAbc} />
      <div class="stats"><Stat v={ages(c.seconds)} l="until it is guessed, on average" /><Stat v={how === 'Plain text' ? 'none needed' : big(c.perSecond)} l="guesses each second" /></div>
      <p class="say" aria-live="polite">{how === 'Plain text' ? 'Nothing to guess. The thief simply reads the passwords, and tries them on people’s email accounts next.' : how === 'Fast hash' ? 'SHA-256 was built to be quick, which is a gift for the thief. Only length still helps here.' : 'bcrypt is slow on purpose. Signing in takes a quarter of a second, and guessing billions of times becomes hopeless.'} Speeds are rounded. Passwords that people invent, such as “Summer2026!”, fall much sooner, because thieves try those first.</p>
    </Sim>
  );
}

const TRIES = [['maria', 'maria'], ['O\'Brien', "O'Brien"], ['the attack', "' OR '1'='1"]] as const;
const WAYS = ['Glued together', 'Sent separately'] as const;
export function Inject() {
  const [way, setWay] = useState<(typeof WAYS)[number]>('Glued together'), [text, setText] = useState("' OR '1'='1");
  const r = lookupUser(text, way === 'Sent separately');
  return (
    <Sim title="The name that is not a name" lead="A small, harmless model of a shop's customer search. Type a name, or use one of the examples, and see what the database understands.">
      <Seg label="How the name reaches the database" value={way} options={WAYS} on={setWay} />
      <div class="ctl"><label><span>Name to search for</span><input type="text" value={text} maxLength={40} spellcheck={false} onInput={(e) => setText(e.currentTarget.value)} /></label>
        <div class="tries">{TRIES.map(([l, v]) => <button type="button" class="btn quiet" onClick={() => setText(v)}>{l}</button>)}</div></div>
      <pre class="sql"><code>{r.before}<mark>{r.input}</mark>{r.after}</code></pre>
      <div class="stats"><Stat v={r.error ? 'error' : r.rows.length} l={r.error ? 'the query is broken' : r.rows.length === 1 ? 'customer found' : 'customers found'} /><Stat v={r.rows.join(', ') || 'nobody'} l="shown on the page" /></div>
      <p class="say" aria-live="polite">{r.error ? 'A perfectly normal Irish name breaks the page. An attacker sees such an error and knows that this door is open.' : r.leak ? 'The quote ended the name early, and the rest became part of the command. The page shows every customer.' : way === 'Sent separately' ? 'The command was fixed before the name arrived. Whatever is typed, it can only ever be a name.' : 'This looks fine, and that is the danger. It works in every test that uses polite names.'}</p>
    </Sim>
  );
}
