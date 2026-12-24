/** Questions for tests and reviews, fetched once from the course's own quizzes. */
export type Question = { id: string; title: string; q: string; options: string[]; right: string; why: string };
type Row = { id: string; title: string; quiz: { q: string; options: string[]; why: string }[] };
let rows: Promise<Row[]> | undefined;
export const bank = (): Promise<Row[]> => (rows ??= fetch('/quiz.json').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).catch((e) => { rows = undefined; throw e; }));
export function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; }
  return a;
}
const ready = (l: Row, x: Row['quiz'][number]): Question => ({ id: l.id, title: l.title, q: x.q, options: shuffle(x.options), right: x.options[0], why: x.why });
export const oneFrom = (l: Row) => ready(l, shuffle(l.quiz)[0]);
/** `n` questions, from as many different lessons as possible. */
export function draw(list: Row[], n: number): Question[] {
  const out: Question[] = [];
  for (let round = 0; out.length < n && round < 3; round++) for (const l of shuffle(list)) { const x = l.quiz[round]; if (x && out.length < n) out.push(ready(l, x)); }
  return shuffle(out);
}
