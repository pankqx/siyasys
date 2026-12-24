import { getCollection } from 'astro:content';
import { ALL } from '../lib/syllabus.ts';
import { TERMS, slug } from '../lib/glossary.ts';
import { written } from '../lib/content.ts';
export async function GET() {
  const w = await written();
  const projects = (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  return Response.json([
    ...projects.map((p) => ({ t: `Build: ${p.data.title}`, d: `Project. ${p.data.idea}`, u: `/projects/${p.id}`, k: 'Lesson' })),
    ...ALL.map((l) => ({ t: l.title, d: `${w.has(l.id) ? 'Lesson' : 'Coming soon'} in ${l.part.title}. ${l.covers}`, u: w.has(l.id) ? `/learn/${l.id}` : `/course#${l.part.slug}`, k: w.has(l.id) ? 'Lesson' : 'Soon' })),
    ...TERMS.map(([t, d]) => ({ t, d, u: `/glossary#${slug(t)}`, k: 'Term' })),
  ]);
}
