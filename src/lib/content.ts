import { getCollection } from 'astro:content';
import { ALL } from './syllabus.ts';

/** Written lessons keyed by id, checked against the syllabus so a misnamed file fails the build. */
export async function written() {
  const all = await getCollection('lessons');
  const known = new Set(ALL.map((l) => l.id));
  for (const e of all) if (!known.has(e.id)) throw new Error(`Lesson file "${e.id}" is not in src/lib/syllabus.ts`);
  return new Map(all.map((e) => [e.id, e]));
}
