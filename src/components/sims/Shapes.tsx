import { useState } from 'preact/hooks';
import { big, CART, project, rent } from '../../lib/models.ts';
import { Range, Sim, Stat } from './ui.tsx';

const list = (r: Record<string, number>) => Object.entries(r).map(([k, c]) => `${c} × ${k}`).join(', ') || 'nothing';

export function Replay() {
  const [n, set] = useState(4), v = project(CART, n);
  return (
    <Sim title="Travel through a shopping basket" lead="Nothing is ever overwritten here. Move through the history, and the three views are worked out again from the events.">
      <div class="ctl"><Range label="Replay the events up to number" value={n} min={0} max={CART.length} on={set} /></div>
      <ol class="history">{CART.map((e, i) => <li class={i < n ? 'on' : ''}><small>{e.at}</small>{e.type === 'Paid' ? 'Paid' : `${e.type} ${e.item}`}</li>)}</ol>
      <div class="views" aria-live="polite">
        <div><b>The basket</b><p>{list(v.items)}</p><p>{v.paid ? `Paid ${v.total}` : `Total ${v.total}`}</p></div>
        <div><b>For marketing</b><p>Put back: {list(v.removed)}</p></div>
        <div><b>For support</b><p>{n ? `Last action at ${CART[n - 1].at}` : 'No actions yet'}</p></div>
      </div>
      <p class="say">{n < 4 ? 'An ordinary table would show the same basket so far.' : 'An ordinary table would have forgotten the mug completely. The events remember that somebody nearly bought it.'}</p>
    </Sim>
  );
}

const usd = (n: number) => (n < 1 ? 'under $1' : '$' + big(n));

export function RentOrBuy() {
  const [r, setR] = useState(6), [ms, setMs] = useState(100), [mb, setMb] = useState(512);
  const perMonth = Math.round(10 ** r), c = rent({ perMonth, ms, gb: mb / 1024 }), most = Math.max(c.functions, c.servers), least = Math.min(c.functions, c.servers);
  const bars: [string, number][] = [['Functions', c.functions], ['Servers', c.servers]];
  return (
    <Sim title="Taxi or your own car?" lead="Functions cost money only while they run. Servers cost money all day. Find the point where the answer changes.">
      <div class="ctl">
        <Range label="Requests a month" value={r} min={4} max={9.5} step={0.1} show={big(perMonth)} on={setR} />
        <Range label="Time for each request" value={ms} min={20} max={2000} step={20} show={`${ms} ms`} on={setMs} />
        <Range label="Memory" value={mb} min={128} max={4096} step={128} show={`${mb} MB`} on={setMb} />
      </div>
      <div class="falls shards">{bars.map(([l, v]) => <div><span>{l}</span><div class="lane"><i style={{ width: `${Math.max(1.5, (v / most) * 100)}%`, background: v === least ? 'var(--yes)' : 'var(--go)' }} /></div><b>{usd(v)}</b></div>)}</div>
      <div class="stats"><Stat v={big(Math.ceil(c.atOnce))} l="requests at the same time, at peak" /><Stat v={c.machines} l="servers needed, at least two" /></div>
      <p class="say" aria-live="polite">{c.functions < c.servers ? 'Functions are cheaper here. The servers would spend most of the day waiting for something to do.' : 'Servers are cheaper here. They are busy enough that paying for each moment costs more than paying for the whole day.'} Typical list prices, rounded: $0.20 for a million calls, $0.0000167 for a gigabyte-second, and $35 a month for a server that handles 20 requests at once. Check current prices before you decide.</p>
    </Sim>
  );
}
