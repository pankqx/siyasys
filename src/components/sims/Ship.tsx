import { useState } from 'preact/hooks';
import { big, burn, release, RELEASES } from '../../lib/models.ts';
import { Range, Seg, Sim, Stat } from './ui.tsx';

export function Release() {
  const [kind, setKind] = useState<(typeof RELEASES)[number]>('All at once'), [notice, setNotice] = useState(5);
  const r = release(kind, notice), fresh = Math.max(1, Math.round(r.share * 20));
  return (
    <Sim title="Ship a bug" lead="The new version fails for one visitor in five, and nobody knows that yet. The site has 10,000 visits a minute. Choose how to release it, and how long it takes you to notice.">
      <Seg label="Way of releasing" value={kind} options={RELEASES} on={setKind} />
      <div class="ctl"><Range label="Time until you notice" value={notice} min={1} max={30} show={`${notice} min`} on={setNotice} /></div>
      <div class="slots workers" role="img" aria-label={`${Math.round(r.share * 100)}% of visitors are on the new version when you notice`}>{Array.from({ length: 20 }, (_, i) => <i class={i < fresh ? 'dead' : ''}>{i < fresh ? 'new' : 'old'}</i>)}</div>
      <div class="stats"><Stat v={`${Math.round(r.share * 100)}%`} l="of visitors on the new version when you notice" /><Stat v={`${r.undo} min`} l="to bring the old version back" /><Stat v={big(r.hurt)} l="failed visits in total" /></div>
      <p class="say" aria-live="polite">{kind === 'All at once' ? 'Everybody meets the bug at the same moment, and the old version must be built and started again.' : kind === 'Rolling' ? 'One server in twenty is replaced each minute. Noticing early helps a lot, and noticing late helps nobody.' : kind === 'Blue-green' ? 'Everybody meets the bug, but the old version is still running next door. Going back is one switch.' : 'Only 1 visitor in 100 tries the new version for the first ten minutes. A bug found in that time is a small story.'}</p>
    </Sim>
  );
}

const SLOS = ['99%', '99.9%', '99.95%'] as const;
export function Budget() {
  const [slo, setSlo] = useState<(typeof SLOS)[number]>('99.9%'), [e, setE] = useState(-2.4);
  const errors = 10 ** e, b = burn(parseFloat(slo) / 100, errors), end = Math.min(30, b.days), left = 1 - Math.min(1, 30 / b.days);
  const time = b.days >= 30 ? 'lasts the month' : b.days >= 2 ? `${b.days.toFixed(0)} days` : b.days * 24 >= 2 ? `${(b.days * 24).toFixed(0)} hours` : `${(b.days * 1440).toFixed(0)} min`;
  return (
    <Sim title="Spend the error budget" lead="Set your promise and the present share of failed requests. The line shows what remains of the month's budget if nothing changes.">
      <Seg label="Your promise" value={slo} options={SLOS} on={setSlo} />
      <div class="ctl"><Range label="Requests that fail now" value={e} min={-4} max={0} step={0.1} show={`${(errors * 100).toPrecision(2).replace('1.0e+2', '100')}%`} on={setE} /></div>
      <svg viewBox="0 0 640 200" class="curve" role="img" aria-label={`The budget is ${b.days >= 30 ? 'not used up within the month' : `gone after ${time}`}`}>
        <path d={`M0 15L${(end / 30) * 640} ${170 - left * 155}L${(end / 30) * 640} 170L0 170Z`} fill={b.alarm === 'none' ? 'var(--yes)' : 'var(--go)'} opacity="0.85" />
        <line x1="0" x2="640" y1="170" y2="170" stroke="currentColor" stroke-width="2" />
        <text x="0" y="193">today</text><text x="320" y="193" text-anchor="middle">day 15</text><text x="640" y="193" text-anchor="end">day 30</text>
      </svg>
      <div class="stats"><Stat v={`${b.rate < 10 ? b.rate.toFixed(1) : big(b.rate)}×`} l="burn rate" /><Stat v={time} l="until the budget is gone" /><Stat v={b.alarm === 'page' ? 'wake someone' : b.alarm === 'ticket' ? 'a ticket for tomorrow' : 'none'} l="the right alarm" /></div>
      <p class="say" aria-live="polite">{b.alarm === 'page' ? 'At this speed the budget will be gone within days or even hours. This is worth waking somebody up.' : b.alarm === 'ticket' ? 'This is too much, but it is slow. Someone should look at it during working hours.' : 'Some requests fail, and that is fine. You promised this much and no more, so everyone may sleep.'}</p>
    </Sim>
  );
}
