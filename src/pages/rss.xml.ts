import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { editions, longDate, paperUrl, picksOf, teaser } from '../lib/data';
import { plain } from '../lib/tex';

/** The picks of the last ten editions, one item per paper. */
export function GET(context: APIContext) {
  return rss({
    title: 'Lattice Daily',
    description: 'Ten new arXiv papers worth your time. Picked and labelled by AI from the abstracts.',
    site: new URL(import.meta.env.BASE_URL, context.site).href,
    customData: '<language>en</language>',
    items: editions.slice(0, 10).flatMap((e) =>
      picksOf(e).map((p) => ({
        title: plain(p.title),
        link: new URL(paperUrl(p), context.site).href,
        // arXiv announces at 20:00 US Eastern, which is already the next day in UTC
        pubDate: new Date(Date.parse(`${e.edition}T00:00:00Z`) + 25 * 3600_000),
        description: `${plain(teaser(p))} (Edition of ${longDate(e.edition)})`,
        categories: p.categories,
      })),
    ),
  });
}
