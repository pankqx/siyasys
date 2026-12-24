import { useState } from 'preact/hooks';
import { big, BOOK, fanout, FEEDS, findRoute, NIGHTS, noShows, placeOrder, ROUTERS, stay, TOWN, type Trade } from '../../lib/models.ts';
import { Range, Seg, Sim, Stat } from './ui.tsx';

export function Feed() {
  const [kind, setKind] = useState<(typeof FEEDS)[number]>('Deliver at once'), [f, setF] = useState(2.5);
  const followers = Math.round(10 ** f), r = fanout(kind, followers), wait = r.seconds < 1 ? 'under 1 s' : r.seconds < 120 ? `${Math.round(r.seconds)} s` : `${Math.round(r.seconds / 60)} min`;
  return (
    <Sim title="One post, how many mailboxes?" lead="Somebody posts a photo. Choose how it reaches the followers, and give the author more and more of them.">
      <Seg label="How posts travel" value={kind} options={FEEDS} on={setKind} />
      <div class="ctl"><Range label="Followers of the author" value={f} min={1} max={8.3} step={0.1} show={big(followers)} on={setF} /></div>
      <div class="stats"><Stat v={big(r.writes)} l="entries written for this post" /><Stat v={wait} l="until the last follower can see it" /><Stat v={r.lists} l="lists read each time somebody opens the app" /></div>
      <p class="say" aria-live="polite">{kind === 'Deliver at once' ? (followers > 1e6 ? 'Millions of mailboxes for a single photo. Some followers see it many minutes after others, and all the other posts wait in line.' : 'The work is done once, when posting. Opening the app is then as easy as opening one drawer.') : kind === 'Collect when reading' ? 'Posting costs nothing, even for a star. But everybody who opens the app must visit 300 lists and sort them, dozens of times a day.' : followers > 1e5 ? 'This author is a star, so the post is not delivered. Followers fetch it when they open the app, together with their finished feed.' : 'An ordinary author, so the post is delivered. Only the few stars that somebody follows are fetched when reading.'} The model assumes 200,000 deliveries a second, and readers who follow 300 people, 5 of them stars.</p>
    </Sim>
  );
}

const SIDES = ['Buy', 'Sell'] as const;
export function OrderBook() {
  const [side, setSide] = useState<(typeof SIDES)[number]>('Buy'), [price, setPrice] = useState(101), [qty, setQty] = useState(40), [book, setBook] = useState(BOOK), [last, setLast] = useState<Trade[] | null>(null);
  const place = () => { const r = placeOrder(book, { side, price, qty }); setBook(r.book); setLast(r.trades); };
  const rows = (s: 'Buy' | 'Sell') => book.filter((o) => o.side === s).sort((a, b) => (s === 'Buy' ? b.price - a.price : a.price - b.price) || a.id - b.id).slice(0, 6);
  const done = last?.reduce((a, t) => a + t.qty, 0) ?? 0;
  return (
    <Sim title="Be the matching engine" lead="Buyers wait on the left, sellers on the right, and the best price is on top. Place an order and see whom it meets.">
      <Seg label="Side" value={side} options={SIDES} on={setSide} />
      <div class="ctl"><Range label="Price limit" value={price} min={95} max={105} on={setPrice} /><Range label="Shares" value={qty} min={10} max={200} step={10} on={setQty} /><div class="tries"><button type="button" class="btn" onClick={place}>Place order</button><button type="button" class="btn quiet" onClick={() => { setBook(BOOK); setLast(null); }}>Start again</button></div></div>
      <div class="book">{SIDES.map((s) => <table><caption>{s === 'Buy' ? 'Buyers' : 'Sellers'}</caption><thead><tr><th>Price</th><th>Shares</th></tr></thead><tbody>{rows(s).map((o) => <tr class={o.mine ? 'mine' : ''}><td>{o.price}</td><td>{o.qty}{o.mine ? ' (yours)' : ''}</td></tr>)}</tbody></table>)}</div>
      <p class="say" aria-live="polite">{!last ? 'A buyer at 101 will meet the cheapest seller first. Try it.' : last.length ? `Traded ${last.map((t) => `${t.qty} at ${t.price}`).join(', ')}. ${done < qty ? 'The rest waits in the book.' : 'Your order is complete.'} The price is always that of the order that was already waiting.` : 'Nobody on the other side accepts this price, so your order waits in the book. Whoever came earlier at the same price is served first.'}</p>
    </Sim>
  );
}

const S = 20, at = (p: readonly [number, number]) => `${p[0] * S + S / 2},${p[1] * S + S / 2}`;
export function Route() {
  const [how, setHow] = useState<(typeof ROUTERS)[number]>('Look everywhere'), [far, setFar] = useState(28), [jam, setJam] = useState(false);
  const to = [far, 6] as const, r = findRoute(how, to, jam), late = r.seconds - findRoute('Aim at the goal', to, jam).seconds, { w, h, across, down, from } = TOWN, all = w * h;
  return (
    <Sim title="Find the quickest way" lead="Every dot is a crossing. Dark lines are motorways, three times as quick as the streets. Choose how the computer searches, and watch how much of the town it has to look at.">
      <Seg label="How to search" value={how} options={ROUTERS} on={setHow} />
      <div class="ctl"><Range label="Distance to the goal" value={far} min={9} max={28} show={`${far - from[0]} blocks`} on={setFar} /><button type="button" class="btn quiet" aria-pressed={jam} onClick={() => setJam(!jam)}>{jam ? 'Clear the jam' : 'Cause a jam'}</button></div>
      <svg class="town" viewBox={`0 0 ${w * S} ${h * S}`} role="img" aria-label={`Map of a town. The search looked at ${r.seen.length} of ${all} crossings and found a route of ${Math.round(r.seconds / 60)} minutes.`}>
        <g class="main">{across.map((y) => <path d={`M${at([0, y])}L${at([w - 1, y])}`} />)}{down.map((x) => <path d={`M${at([x, 0])}L${at([x, h - 1])}`} />)}</g>
        {jam && <path class="jam" d={`M${at([10, 3])}L${at([20, 3])}`} />}
        <g class="dots">{Array.from({ length: all }, (_, i) => <circle cx={(i % w) * S + S / 2} cy={Math.floor(i / w) * S + S / 2} r="2" />)}</g>
        <g class="seen">{r.seen.map(([x, y]) => <circle cx={x * S + S / 2} cy={y * S + S / 2} r="6" />)}</g>
        <path class="way" d={`M${r.path.map(at).join('L')}`} />
        <circle class="end" cx={from[0] * S + S / 2} cy={from[1] * S + S / 2} r="9" /><circle class="end goal" cx={to[0] * S + S / 2} cy={to[1] * S + S / 2} r="9" />
      </svg>
      <div class="stats"><Stat v={r.seen.length} l={`of ${all} crossings looked at`} /><Stat v={`${Math.round(r.seconds / 60)} min`} l="travel time of the route found" /></div>
      <p class="say" aria-live="polite">{how === 'Look everywhere' ? 'The search spreads like water in every direction, even away from the goal. The answer is right, and most of the work was for nothing.' : how === 'Aim at the goal' ? 'Crossings that lie towards the goal come first, and the answer is still exactly right. The nearer the goal, the more this saves.' : 'Side streets count only near the start and the goal. In between, only the motorways are searched.' + (late ? ` This time it missed a way that is ${late} seconds quicker. Real systems prepare exact shortcuts so that this cannot happen.` : '')} {jam ? 'With the jam, the same search simply finds another way. The roads are the same, only the times have changed.' : ''}</p>
    </Sim>
  );
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export function Nights() {
  const [arrive, setArrive] = useState(3), [n, setN] = useState(3), [extra, setExtra] = useState(0);
  const last = Math.min(n, NIGHTS.length - arrive), s = stay(arrive, last, extra), day = (i: number) => `${DAYS[i % 7]} ${i + 1}`, x = noShows(s.sell);
  return (
    <Sim title="Is there a room for the whole stay?" lead="A hotel has 100 double rooms. Each box is one night and shows how many are reserved. Choose a stay, and look at its fullest night.">
      <div class="ctl"><Range label="Arrival" value={arrive} min={0} max={13} show={day(arrive)} on={setArrive} /><Range label="Nights" value={n} min={1} max={6} show={String(last)} on={setN} /><Range label="Rooms sold beyond the 100" value={extra} min={0} max={12} on={setExtra} /></div>
      <ol class="nights">{NIGHTS.map((r, i) => <li class={i >= arrive && i < arrive + last ? (s.sell - r <= 0 ? 'in full' : 'in') : ''}><small>{day(i)}</small><b>{r}</b><small>{s.sell - r <= 0 ? 'full' : `${s.sell - r} free`}</small></li>)}</ol>
      <div class="stats"><Stat v={s.free} l="rooms free for the whole stay" /><Stat v={x.empty.toFixed(1)} l="rooms empty on a night that is sold out" /><Stat v={x.turned < 0.001 ? 'under 0.1%' : `${(x.turned * 100).toFixed(1)}%`} l="chance that somebody finds no bed that night" /></div>
      <p class="say" aria-live="polite">{s.free ? `Yes. The fullest night decides: ${s.free} ${s.free === 1 ? 'room is' : 'rooms are'} left. A booking adds one to ${last === 1 ? 'this night' : `all ${last} nights`}, or to none.` : `No. ${s.full === 1 ? 'One night is' : `${s.full} nights are`} full, so the whole stay is impossible, however empty the others are.`} {extra === 0 ? 'About 8 in 100 guests never come, so even a sold-out hotel has empty rooms.' : x.turned > 0.1 ? 'This is bold. Every now and then, somebody will stand in the lobby without a bed.' : 'A few extra sales fill rooms that would have stayed empty, at a small risk.'}</p>
    </Sim>
  );
}
