import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const lessons = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/lessons' }),
  schema: z.object({
    minutes: z.number(),
    idea: z.string(),
    recap: z.array(z.string()).min(3),
    // The first option is the correct one. The page shuffles them.
    quiz: z.array(z.object({ q: z.string(), options: z.array(z.string()).min(3), why: z.string() })).min(3),
  }),
});
const projects = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/projects' }),
  schema: z.object({
    order: z.number(),
    title: z.string(),
    look: z.number(),                  // whose colours to borrow: the number of a course part, from 0
    landmark: z.string(),
    hours: z.string(),
    idea: z.string(),
    asked: z.string(),                 // the way an interviewer says it
    skills: z.array(z.string()).min(3),
    before: z.array(z.string()).min(2), // lessons to read first
    recap: z.array(z.string()).min(3),
    quiz: z.array(z.object({ q: z.string(), options: z.array(z.string()).min(3), why: z.string() })).min(3),
  }),
});
export const collections = { lessons, projects };
