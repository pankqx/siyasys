import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';

// Set SITE_URL in the host's settings once the site has a domain.
// The sitemap and canonical links are only produced when it is known.
const site = process.env.SITE_URL || undefined;

export default defineConfig({
  site,
  integrations: [mdx(), preact(), ...(site ? [sitemap()] : [])],
  markdown: { shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' }, wrap: false } },
});
