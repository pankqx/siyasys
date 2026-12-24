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
export const collections = { lessons };
