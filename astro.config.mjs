import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';

// The sitemap and canonical links need the public address. Vercel provides it, also for a custom domain.
// On another host, set SITE_URL in its settings.
const live = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = process.env.SITE_URL || (live ? `https://${live}` : undefined);

export default defineConfig({
  site,
  integrations: [mdx(), preact(), ...(site ? [sitemap()] : [])],
  markdown: { shikiConfig: { themes: { light: 'github-light-high-contrast', dark: 'github-dark-default' }, wrap: false } },
});
