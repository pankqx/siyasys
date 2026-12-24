import { getCollection } from 'astro:content';
import { ALL } from '../lib/syllabus.ts';
import { TERMS, slug } from '../lib/glossary.ts';
import { written } from '../lib/content.ts';
import { STORIES } from '../lib/stories.ts';
import { PRODUCTS } from '../lib/grow.ts';
import { CASES } from '../lib/cases.ts';
import { SHEETS } from '../lib/sheets.ts';
import { PARTS } from '../lib/syllabus.ts';
export async function GET() {
  const w = await written();
  const projects = (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  return Response.json([
    ...projects.map((p) => ({ t: `Build: ${p.data.title}`, d: `Project. ${p.data.idea}`, u: `/projects/${p.id}`, k: 'Lesson' })),
    ...ALL.map((l) => ({ t: l.title, d: `${w.has(l.id) ? 'Lesson' : 'Coming soon'} in ${l.part.title}. ${l.covers}`, u: w.has(l.id) ? `/learn/${l.id}` : `/course#${l.part.slug}`, k: w.has(l.id) ? 'Lesson' : 'Soon' })),
    ...STORIES.map((s) => ({ t: s.title, d: `Step by step. ${s.idea}`, u: `/scenes/${s.slug}`, k: 'Scene' })),
    ...PRODUCTS.map((s) => ({ t: s.title, d: `Stage by stage. ${s.idea}`, u: `/grow/${s.slug}`, k: 'Scene' })),
    ...CASES.map((c) => ({ t: c.title, d: `Case to repair. ${c.report}`, u: `/fix/${c.slug}`, k: 'Case' })),
    ...SHEETS.map((s) => ({ t: `${PARTS.find((p) => p.slug === s.part)!.title}: cheatsheet`, d: `${s.core} ${s.signs.map((r) => r[0]).join('. ')}`, u: `/cheatsheets/${s.part}`, k: 'Sheet' })),
    ...TERMS.map(([t, d]) => ({ t, d, u: `/glossary#${slug(t)}`, k: 'Term' })),
  ]);
}
