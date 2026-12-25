import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://rxwhizz.github.io',
  base: '/lattice-daily',
  trailingSlash: 'always',
  outDir: process.env.LATTICE_OUT ?? './dist',
  // Every script is a file of our own: the content policy allows no inline code.
  vite: { build: { assetsInlineLimit: 0 } },
});
