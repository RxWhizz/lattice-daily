import katex from 'katex';

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const unescape = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(+n))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');

const FORMULA = /((?<!\\)\$[^$]+(?<!\\)\$)/;

/** Applies one function to the formulas of a text and another to everything else. */
const split = (s: string, formula: (f: string) => string, text: (t: string) => string) =>
  s
    .split(FORMULA)
    .map((part, i) => (i % 2 ? formula(part.slice(1, -1)) : text(part)))
    .join('');

const dollars = (f: string) => `$${f}$`;

/** Formulas that authors left without dollar signs get them, so that one path renders them all. */
function delimit(source: string): string {
  const marked = source.replace(/\\\((.+?)\\\)|\\\[(.+?)\\\]/g, (_, a?: string, b?: string) =>
    dollars(a ?? b ?? ''),
  );
  const brackets = split(marked, dollars, (t) =>
    t.replace(/\{?\\left.*\\right[)\]|.](?:\}?\^\{[^{}]*\})?/g, dollars),
  );
  // K_{X->Y}, 10^{-15}: only the script is certain to be a formula
  return split(brackets, dollars, (t) =>
    t.replace(/(?<=[\w)\]])(?:[_^]\{[^{}$]+\})+/g, (script) => dollars(`{}${script}`)),
  );
}

/** arXiv text keeps some LaTeX outside formulas: \%, \emph{...}, ``quotes'', --, \cite{...} */
function prose(s: string): string {
  return (
    s
      .replace(/[ ~]?\\cite[a-z]*\*?(?:\[[^\]]*\])*\{[^{}]*\}/g, '')
      .replace(/\\[a-zA-Z]+\{([^{}]*)\}/g, '$1')
      .replace(/\\,/g, '\u202f')
      .replace(/\\ /g, ' ')
      .replace(/\\([%&#_$])/g, '$1')
      // a macro of the authors that arXiv does not expand: its name is all there is
      .replace(/\\([a-zA-Z]+)/g, '$1')
      // braces that group a sentence; {100} and {128, 256} are notation and stay
      .replace(/(?<=^|\s)\{([A-Z][a-z]* [^{}]*)(?:\}|$)/g, '$1')
      // 10^-3, cm^-2 and 10^6, but not a name such as Pass^1
      .replace(/(?<=\d)\^([-+]?\d+)|(?<=[a-z)\]])\^(-\d+)/g, (_, a?: string, b?: string) => high(a ?? b ?? ''))
      .replace(/``|''/g, '"')
      .replace(/`([^`'\n]+)'/g, '‘$1’')
      .replace(/---/g, '—')
      .replace(/--/g, '–')
      .replace(/(?<!\\)~/g, '\u00a0')
  );
}

/** One formula as MathML, without KaTeX's copy of the source: search would read it as text. */
function mathml(formula: string): string | null {
  try {
    return katex
      .renderToString(formula, { output: 'mathml', trust: false, strict: 'ignore' })
      .replace(/<annotation[\s\S]*?<\/annotation>/g, '');
  } catch {
    return null;
  }
}

/** arXiv text as safe HTML: formulas become MathML, everything else is escaped. */
export const tex = (source: string) =>
  split(delimit(source), (f) => mathml(f) ?? escape(f), (t) => escape(prose(t)));

const LOW = '₀₁₂₃₄₅₆₇₈₉', HIGH = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const low = (s: string) => (/^\d+$/.test(s) ? s.replace(/\d/g, (d) => LOW[+d]) : s);
function high(s: string): string {
  if (s === '∘') return '°';
  if (/^[°′″*∗†‡]+$/.test(s)) return s;
  if (/^[-−+]?\d*[-−+]?$/.test(s))
    return s
      .replace(/\d/g, (d) => HIGH[+d])
      .replace(/[-−]/g, '⁻')
      .replace(/\+/g, '⁺');
  return /^[\p{L}\p{N}]$/u.test(s) ? `^${s}` : `^(${s})`;
}
const group = (s: string) => ([...s].length > 1 ? `(${s})` : s);

/**
 * KaTeX's MathML as plain characters: ZrTe₃, 10⁻³, 1.5°.
 * With `digits`, subscripts stay ordinary digits, so that a search for "ZrO2" finds them.
 */
export function mathText(xml: string, digits = false): string {
  const sub = digits ? (s: string) => s : low;
  const stack: { tag: string; kids: string[] }[] = [{ tag: '', kids: [] }];
  for (const [, close, tag, empty, text] of xml.matchAll(/<(\/?)([a-z]+)[^>]*?(\/?)>|([^<]+)/g)) {
    if (text !== undefined) {
      stack[stack.length - 1].kids.push(unescape(text));
    } else if (!close && !empty) {
      stack.push({ tag, kids: [] });
    } else {
      const kids = close ? stack.pop()!.kids : [];
      const [a = '', b = '', c = ''] = kids;
      const value: Record<string, () => string> = {
        msub: () => a + sub(b),
        msup: () => a + high(b),
        msubsup: () => a + sub(b) + high(c),
        mfrac: () => `${group(a)}/${group(b)}`,
        msqrt: () => `√${group(kids.join(''))}`,
        // crystallographers write a bar over a digit as a minus sign: Pm-3m. Other accents are dropped
        mover: () => (/^\d$/.test(a) && /[¯ˉ‾―_]/.test(b) ? `-${a}` : a),
        mspace: () => ' ',
      };
      stack[stack.length - 1].kids.push((value[tag] ?? (() => kids.join('')))());
    }
  }
  return stack[0].kids.join('').replace(/[\u2061-\u2064\u200b]/g, '');
}

/** The same text without markup, for titles and feeds. */
export const plain = (source: string) =>
  split(
    delimit(source),
    (f) => {
      const xml = mathml(f);
      return xml === null ? f : mathText(xml);
    },
    prose,
  );

/** Units come as plain text: 10^6, cm^-1, m_0. */
export const unit = (s: string) =>
  s
    .replace(/\^\{?([-+]?\d+)\}?/g, (_, n: string) => high(n))
    .replace(/_\{?(\d+)\}?/g, (_, n: string) => low(n));
