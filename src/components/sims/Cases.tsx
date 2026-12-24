import { useState } from 'preact/hooks';
import { big, BOOK, fanout, FEEDS, placeOrder, type Trade } from '../../lib/models.ts';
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
