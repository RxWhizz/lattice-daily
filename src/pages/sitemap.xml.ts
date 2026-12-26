import type { APIContext } from 'astro';
import { editionUrl, editions, paperUrl, picksOf, url } from '../lib/data';

/**
 * What search engines should read first: the editions and their picks. The other papers are
 * linked from their edition and can be indexed too, but they are not put forward here.
 */
export function GET(context: APIContext) {
  const newest = editions[0]?.edition;
  const pages = new Map<string, string | undefined>([
    [url(), newest],
    [url('archive/'), newest],
    [url('about/'), undefined],
  ]);
  for (const e of editions) {
    pages.set(editionUrl(e), e.edition);
    for (const p of picksOf(e)) if (!pages.has(paperUrl(p))) pages.set(paperUrl(p), e.edition);
  }
  const entries = [...pages].map(([path, date]) => {
    const lastmod = date ? `<lastmod>${date}</lastmod>` : '';
    return `<url><loc>${new URL(path, context.site).href}</loc>${lastmod}</url>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
}
