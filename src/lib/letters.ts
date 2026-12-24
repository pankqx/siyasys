/** SIYASYS as a wall of blocks. Each letter is 3 wide and 5 tall. */
import { box, P, type Face, type Mat } from './iso.ts';
const FONT: Record<string, string[]> = {
  S: ['###', '#..', '###', '..#', '###'], I: ['###', '.#.', '.#.', '.#.', '###'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], A: ['###', '#.#', '###', '#.#', '#.#'],
};
export type Cube = { faces: Face[]; letter: number; x: number; z: number };
export function wordCubes(word = 'SIYASYS'): Cube[] {
  const cubes: Cube[] = [];
  const mats: Mat[] = ['roof', 'wall', 'acc', 'wall', 'roof', 'wall', 'acc'];
  [...word].forEach((ch, li) => FONT[ch].forEach((row, ri) => [...row].forEach((c, ci) => {
    if (c === '#') cubes.push({ letter: li, x: li * 4 + ci, z: 4 - ri, faces: box(li * 4 + ci, 0, 4 - ri, 1, 1, 1, mats[li]) });
  })));
  return cubes.sort((a, b) => a.x - b.x || a.z - b.z);
}
/** The path a ball takes when it hops along the top of the word. */
export function hopPath(word = 'SIYASYS'): string {
  let d = '';
  for (let i = 0; i < word.length; i++) {
    const [x, y] = P(i * 4 + 1, 0, word[i] === 'Y' ? 3.4 : 5.4);
    if (!i) d = `M${x} ${y}`;
    else { const [px, py] = P(i * 4 - 3, 0, word[i - 1] === 'Y' ? 3.4 : 5.4); d += `Q${(px + x) / 2} ${Math.min(py, y) - 90} ${x} ${y}`; }
  }
  return d;
}
