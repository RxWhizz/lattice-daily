import { defineConfig, fontProviders } from 'astro/config';

const family = (name, cssVariable, cuts, fallbacks) => ({
  provider: fontProviders.local(),
  name,
  cssVariable,
  fallbacks,
  options: {
    variants: cuts.map(([file, weight, style]) => ({ src: [`./node_modules/${file}.woff2`], weight, style, display: 'swap' })),
  },
});
const variable = (pkg, cut) => `@fontsource-variable/${pkg}/files/${pkg}-latin-${cut}`;

export default defineConfig({
  site: 'https://rxwhizz.github.io',
  base: '/lattice-daily',
  trailingSlash: 'always',
  outDir: process.env.LATTICE_OUT ?? './dist',
  // The fonts are files of this site, each with a fallback of the same measures: the page does not jump.
  fonts: [
    family('Manufacturing Consent', '--font-masthead', [['@fontsource/manufacturing-consent/files/manufacturing-consent-latin-400-normal', 400, 'normal']], ['Georgia', 'serif']),
    family('Newsreader', '--font-title', [[variable('newsreader', 'opsz-normal'), '200 800', 'normal'], [variable('newsreader', 'wght-italic'), '200 800', 'italic']], ['Georgia', 'serif']),
    family('Source Serif 4', '--font-text', [[variable('source-serif-4', 'wght-normal'), '200 900', 'normal'], [variable('source-serif-4', 'wght-italic'), '200 900', 'italic']], ['Georgia', 'serif']),
    family('Inter', '--font-ui', [[variable('inter', 'wght-normal'), '100 900', 'normal']], ['Arial', 'sans-serif']),
    family('JetBrains Mono', '--font-figures', [[variable('jetbrains-mono', 'wght-normal'), '100 800', 'normal']], ['Courier New', 'monospace']),
  ],
  // Every script is a file of our own: the content policy allows no inline code.
  vite: { build: { assetsInlineLimit: 0 } },
});
