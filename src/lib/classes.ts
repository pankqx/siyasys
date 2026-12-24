/**
 * Class diagrams from text. One line for each box, `Name col,row "first line; second line"`, with `interface` at the
 * end for a contract without code. One line for each connection: `A has B "label"`, `A is B` or `A uses B`.
 */
export type Box = { name: string; col: number; row: number; lines: string[]; contract: boolean; x: number; y: number; w: number; h: number };
type Kind = 'has' | 'is' | 'uses';
export type Link = { from: Box; to: Box; kind: Kind; label: string; d: string; dashed: boolean; mark: string; hollow: boolean; tx: number; ty: number; anchor: 'start' | 'middle' };

const CHAR = 8.1, LINE = 21, PAD = 12, GAPX = 74, GAPY = 62, HEAD = 34;

export function parseClasses(text: string): { boxes: Box[]; links: Link[]; w: number; h: number } {
  const boxes: Box[] = [], raw: { a: string; kind: Kind; b: string; label: string }[] = [];
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const box = line.match(/^(\w+) (\d+),(\d+)(?: "([^"]*)")?( interface)?$/), link = line.match(/^(\w+) (has|is|uses) (\w+)(?: "([^"]*)")?$/);
    if (box) boxes.push({ name: box[1], col: +box[2], row: +box[3], lines: (box[4] ?? '').split(';').map((s) => s.trim()).filter(Boolean), contract: !!box[5], x: 0, y: 0, w: 0, h: 0 });
    else if (link) raw.push({ a: link[1], kind: link[2] as Kind, b: link[3], label: link[4] ?? '' });
    else throw new Error(`Class diagram: cannot read "${line}"`);
  }
  const cols = Math.max(...boxes.map((b) => b.col)) + 1, rows = Math.max(...boxes.map((b) => b.row)) + 1;
  const wide = Array.from({ length: cols }, (_, c) => Math.max(110, ...boxes.filter((b) => b.col === c).flatMap((b) => [b.name.length * 9.4, ...b.lines.map((l) => l.length * CHAR)].map((v) => v + 2 * PAD))));
  const tall = (b: Box) => HEAD + (b.lines.length ? b.lines.length * LINE + 12 : 0) + (b.contract ? 15 : 0);
  const high = Array.from({ length: rows }, (_, r) => Math.max(0, ...boxes.filter((b) => b.row === r).map(tall)));
  const sum = (list: number[], n: number, gap: number) => list.slice(0, n).reduce((s, v) => s + v + gap, 0);
  for (const b of boxes) { b.w = wide[b.col]; b.h = tall(b); b.x = sum(wide, b.col, GAPX) + 2; b.y = sum(high, b.row, GAPY) + 2; }

  // Each side of a box shares out its places among the lines that end there.
  const find = (n: string) => { const b = boxes.find((x) => x.name === n); if (!b) throw new Error(`Class diagram: no box "${n}"`); return b; };
  const ends = raw.map((l) => { const a = find(l.a), b = find(l.b); return { ...l, a, b, flat: a.row === b.row }; });
  const side = (b: Box, o: Box) => (b.row === o.row ? (o.col > b.col ? 'r' : 'l') : o.row > b.row ? 'b' : 't');
  const port = (b: Box, o: Box, me: (typeof ends)[number]): [number, number] => {
    const s = side(b, o), all = ends.filter((e) => (e.a === b && side(b, e.b) === s) || (e.b === b && side(b, e.a) === s)).map((e) => ({ e, o: e.a === b ? e.b : e.a })).sort((p, q) => p.o.col - q.o.col || p.o.row - q.o.row);
    const t = (all.findIndex((x) => x.e === me) + 1) / (all.length + 1);
    return s === 'r' ? [b.x + b.w, b.y + Math.min(b.h, o.h) / 2] : s === 'l' ? [b.x, b.y + Math.min(b.h, o.h) / 2] : [b.x + b.w * t, s === 'b' ? b.y + b.h : b.y];
  };
  const links = ends.map((me): Link => {
    const { a, b, kind, label, flat } = me, p = port(a, b, me), q = port(b, a, me);
    // A straight line takes the place of the busier side, where it would otherwise meet a neighbour.
    const busy = (box: Box, o: Box) => ends.filter((e) => (e.a === box && side(box, e.b) === side(box, o)) || (e.b === box && side(box, e.a) === side(box, o))).length;
    if (!flat && a.col === b.col) p[0] = q[0] = busy(a, b) > busy(b, a) ? p[0] : q[0];
    const again = ends.findIndex((e) => (e.a === b && e.b === a) || (e.a === a && e.b === b)) < ends.indexOf(me) ? 11 : 0;
    const down = q[1] > p[1], upper = down ? a : b, mid = sum(high, upper.row + 1, GAPY) - GAPY / 2 + 2 + again;
    const d = flat ? `M${p[0]} ${p[1]}H${q[0]}` : `M${p[0]} ${p[1]}V${mid}H${q[0]}V${q[1]}`;
    // The mark sits at the owner for "has", and at the other end for the two others.
    const [mx, my] = kind === 'has' ? p : q, turn = flat ? ((kind === 'has') === (q[0] > p[0]) ? 0 : 180) : (kind === 'has') === down ? 90 : 270;
    const shape = kind === 'has' ? 'M0 0L9 -6L18 0L9 6Z' : kind === 'is' ? 'M0 0L15 -9V9Z' : 'M12 -7L0 0L12 7';
    return {
      from: a, to: b, kind, label, d, dashed: kind === 'uses' || (kind === 'is' && b.contract), hollow: kind !== 'has', mark: `translate(${mx} ${my}) rotate(${turn})|${shape}`,
      tx: flat ? (p[0] + q[0]) / 2 : q[0] + 8, ty: flat ? p[1] - 9 : down ? q[1] - 14 : q[1] + 20, anchor: flat ? 'middle' : 'start',
    };
  });
  return { boxes, links, w: Math.max(...boxes.map((b) => b.x + b.w)) + 2, h: Math.max(...boxes.map((b) => b.y + b.h)) + 2 };
}

const WORDS: Record<Kind, string> = { has: 'has', is: 'is a kind of', uses: 'uses' };
export const describe = (g: ReturnType<typeof parseClasses>) =>
  `Class diagram. ${g.boxes.map((b) => `${b.name}${b.lines.length ? `: ${b.lines.join(', ')}` : ''}.`).join(' ')} ${g.links.map((l) => `${l.from.name} ${WORDS[l.kind]} ${l.to.name}${l.label ? ` (${l.label})` : ''}.`).join(' ')}`;
