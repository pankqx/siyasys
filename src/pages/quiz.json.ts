import { ALL } from '../lib/syllabus.ts';
import { written } from '../lib/content.ts';
/** Every quiz question of the course, for the level tests and the daily review. The first option is the right one. */
export async function GET() {
  const w = await written();
  return Response.json(ALL.filter((l) => w.has(l.id)).map((l) => ({ id: l.id, title: l.title, quiz: w.get(l.id)!.data.quiz })));
}
