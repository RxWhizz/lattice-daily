// After `astro build`: index the papers for search, then check what will be published.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import * as pagefind from 'pagefind';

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
  const { errors, page_count } = await index.addDirectory({ path: out });
  if (errors.length || !page_count) throw new Error(`search index: ${page_count} pages. ${errors}`);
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
  if (/<script(?![^>]*\bsrc=)[^>]*>/.test(html)) problems.push(`${page}: inline script`);
}
if (problems.length) {
  console.error(problems.slice(0, 20).join('\n'));
  process.exit(1);
}
console.log(`checked ${pages.length} pages: links resolve and no inline scripts`);
