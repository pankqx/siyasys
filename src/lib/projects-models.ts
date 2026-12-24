/** What a race for the same seats does, if `gap` ms pass between looking and taking. Buyers press at random moments. */
export function sellSeats(buyers: number, gap: number, atomic: boolean, seats = 24): number[] {
  const first = new Map<number, number>(), owners = Array<number>(seats).fill(0);
  let seed = 7;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const clicks = Array.from({ length: buyers }, () => ({ seat: Math.floor(next() ** 1.6 * seats), at: next() * 1000 })).sort((a, b) => a.at - b.at);
  for (const { seat, at } of clicks) {
    const taken = first.get(seat);
    if (taken === undefined) { first.set(seat, at + gap); owners[seat] = 1; }
    else if (!atomic && at < taken) owners[seat]++;  // the first buyer has looked, but not yet written
  }
  return owners;
}
