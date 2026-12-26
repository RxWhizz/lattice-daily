// After `astro build`: index the papers for search, then check what will be published.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import * as pagefind from 'pagefind';
import { mathText } from '../src/lib/tex.ts';

const out = resolve(process.env.LATTICE_OUT ?? 'dist');
const data = resolve(process.env.LATTICE_DATA ?? 'data');
const base = '/lattice-daily/';
const files = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const path = join(dir, f);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

const live = JSON.parse(readFileSync(join(data, 'site.json'), 'utf8')).status === 'live';
if (live) {
  const { index } = await pagefind.createIndex();
  // Only papers are searched. Their formulas are read as text: ZrO2, not a tree of symbols.
  const asText = (math) => mathText(math, true).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let page_count = 0;
  for (const page of files(join(out, 'paper')).filter((f) => f.endsWith('index.html'))) {
    const content = readFileSync(page, 'utf8').replace(/<math[\s\S]*?<\/math>/g, asText);
    const url = `/${relative(out, page).replace(/index\.html$/, '')}`;
    const { errors } = await index.addHTMLFile({ url, content });
    if (errors.length) throw new Error(`search index: ${page}: ${errors}`);
    page_count++;
  }
  if (!page_count) throw new Error('search index: no papers');
  await index.writeFiles({ outputPath: join(out, 'pagefind') });
  console.log(`search: ${page_count} pages read for search`);
}
await pagefind.close();

const problems = [];
const pages = files(out).filter((f) => f.endsWith('.html'));
if (!live && existsSync(join(out, 'paper'))) problems.push('papers were built before launch');
for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  for (const [, link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (!link.startsWith('/')) continue;
    const path = decodeURI(link.split(/[?#]/)[0]);
    const target = join(out, path.slice(base.length));
    const file = path.endsWith('/') ? join(target, 'index.html') : target;
    if (!path.startsWith(base) || !existsSync(file)) problems.push(`${page}: broken link ${link}`);
  }
  // structured data for search engines is not code: browsers never run it
  if (/<script(?![^>]*\bsrc=)(?! type="application\/ld\+json")[^>]*>/.test(html)) problems.push(`${page}: inline script`);
}
if (live) {
  const map = readFileSync(join(out, 'sitemap.xml'), 'utf8');
  const listed = [...map.matchAll(/<loc>https:\/\/[^/]+([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (listed.length < 4) problems.push(`the sitemap lists ${listed.length} pages`);
  for (const path of listed) {
    const file = join(out, path.slice(base.length), 'index.html');
    if (!existsSync(file)) problems.push(`sitemap: ${path} does not exist`);
    else if (readFileSync(file, 'utf8').includes('content="noindex"')) problems.push(`sitemap: ${path} is hidden from search engines`);
  }
}
if (problems.length) {
  console.error(problems.slice(0, 20).join('\n'));
  process.exit(1);
}
console.log(`checked ${pages.length} pages: links resolve and no inline scripts`);
