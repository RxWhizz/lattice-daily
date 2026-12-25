import katex from 'katex';

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** arXiv text keeps some LaTeX outside formulas: \%, \emph{...}, ``quotes'', -- */
function prose(s: string): string {
  return s
    .replace(/\\(?:emph|textit|textbf|texttt|textsc|text|mbox)\{([^{}]*)\}/g, '$1')
    .replace(/\\([%&#_$])/g, '$1')
    .replace(/``|''/g, '"')
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/(?<!\\)~/g, '\u00a0');
}

/** arXiv text as safe HTML: formulas become MathML, everything else is escaped. */
export function tex(source: string): string {
  return source
    .split(/((?<!\\)\$[^$]+(?<!\\)\$)/)
    .map((part, i) => {
      if (i % 2 === 0) return escape(prose(part));
      const formula = part.slice(1, -1);
      try {
        return katex.renderToString(formula, { output: 'mathml', trust: false, strict: 'ignore' });
      } catch {
        return escape(formula);
      }
    })
    .join('');
}

/** The same text without markup, for titles, feeds and search. */
export const plain = (source: string) =>
  prose(source.replace(/(?<!\\)\$([^$]+)(?<!\\)\$/g, (_, f: string) => f.replace(/\\(?:mathrm|text|rm)\b|[{}]/g, '').replace(/\\([a-zA-Z]+)/g, '$1')));
