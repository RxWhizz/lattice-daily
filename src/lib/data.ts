import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

export interface Label { id: string; main: boolean }
export interface Result { metric: string; value: number; unit: string | null; evidence: string }
export interface Paper {
  arxiv_id: string; version: number; title: string; authors: string[]; abstract: string;
  submitted: string; categories: string[]; reviewed: boolean; field: string | null;
  labels: Label[]; article_type: string | null; keywords: string[]; summary: string | null;
  results: Result[]; limitations: string[]; code_released: boolean; dataset_released: boolean;
}
export interface Edition { edition: string; announced: number; summaries: boolean; picks: string[]; papers: Paper[] }
interface Node { label: string; group: string; parent: string | null }

// The private pipeline points this at its own folder to preview an edition before publishing it.
const root = resolve(process.env.LATTICE_DATA ?? 'data');
const read = <T>(...path: string[]): T => JSON.parse(readFileSync(join(root, ...path), 'utf8'));

export const live = read<{ status: string }>('site.json').status === 'live';

/** Newest first. Empty until the site is live, so that nothing unfinished can leak out. */
export const editions: Edition[] =
  live && existsSync(join(root, 'editions'))
    ? readdirSync(join(root, 'editions'))
        .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
        .sort()
        .reverse()
        .map((f) => read<Edition>('editions', f))
    : [];

const nodes = editions.length ? read<{ nodes: Record<string, Node> }>('taxonomy.json').nodes : {};

/** Shorter names than the taxonomy's, for tight places. Anything missing uses the taxonomy. */
const SHORT: Record<string, string> = {
  ai: 'AI',
  agents: 'Agents',
  swe: 'AI for code',
  infra: 'AI infrastructure',
  'science.ai4science': 'AI for science',
  'science.ai4materials': 'AI for materials',
  'science.materials': 'Materials',
  'science.physics': 'Computational physics',
  'science.quantum': 'Quantum',
  'science.energy': 'Semiconductors, energy',
};
export const nodeName = (id: string) => nodes[id]?.label ?? id;
export const fieldName = (id: string | null) => (id ? (SHORT[id] ?? nodeName(id)) : 'Other');

export interface FieldGroup { id: string; name: string; papers: Paper[] }

/** Papers by field, in taxonomy order; papers without a field go last. */
export function byField(papers: Paper[]): FieldGroup[] {
  const order = [...Object.keys(nodes), ''];
  const groups = new Map<string, Paper[]>();
  for (const p of papers) groups.set(p.field ?? '', [...(groups.get(p.field ?? '') ?? []), p]);
  return [...groups]
    .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
    .map(([id, list]) => ({ id: id || 'other', name: fieldName(id || null), papers: list }));
}

export function picksOf(e: Edition): Paper[] {
  return e.picks.map((id) => {
    const paper = e.papers.find((p) => p.arxiv_id === id);
    if (!paper) throw new Error(`edition ${e.edition}: pick ${id} is not in the edition`);
    return paper;
  });
}

const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const url = (path = '') => base + path;
export const slug = (p: Paper) => p.arxiv_id.replaceAll('/', '_');
export const paperUrl = (p: Paper) => url(`paper/${slug(p)}/`);
/** Every paper of the same field, newest first. */
export const fieldUrl = (p: Paper) => url(`search/?field=${encodeURIComponent(fieldName(p.field))}`);
export const editionUrl = (e: Edition) => url(`edition/${e.edition}/`);
export const arxivUrl = (p: Paper) => `https://arxiv.org/abs/${p.arxiv_id}`;

const day = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`);
const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(day(iso));
export const longDate = (iso: string) =>
  format(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', '');
export const shortDate = (iso: string) =>
  format(iso, { day: 'numeric', month: 'short', year: 'numeric' });
export const monthName = (iso: string) => format(iso, { month: 'long', year: 'numeric' });

/** The summary, or the start of the abstract when an edition has no AI-written text. */
export function teaser(p: Paper): string {
  if (p.summary) return p.summary;
  const words = p.abstract.split(' ');
  let end = 60;
  // never cut inside a formula
  while (end < words.length && words.slice(0, end).join(' ').split('$').length % 2 === 0) end++;
  return end < words.length ? `${words.slice(0, end).join(' ')} …` : p.abstract;
}

/** A description for search results: whole words, up to the length Google shows. */
export function brief(text: string, max = 160): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[,;:.]$/, '')}…`;
}

export function authorLine(p: Paper, max = 3): string {
  const names = p.authors.slice(0, max).join(', ');
  return p.authors.length > max ? `${names} and ${p.authors.length - max} more` : names;
}

/** "1024" -> "1,024"; small decimals stay as written. */
export const figure = (r: Result) =>
  new Intl.NumberFormat('en-US', { maximumSignificantDigits: 12 }).format(r.value);
/** Units that read as one word with the number: 5.9%, 3.2x */
export const tight = (r: Result) => /^(%|x|×|°)/.test(r.unit ?? '');
