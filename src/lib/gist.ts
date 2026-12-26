/** Ends that are not the end of a sentence: e.g., vs., et al., initials; but "at 4 K." is one. */
const ABBREVIATION = /(?:\b(?:e\.g|i\.e|cf|vs|etc|al|approx|resp|Fig|Figs|Eq|Eqs|Ref|Refs|Sec|No|Dr|St)|(?<!\d\s)\b[A-Z])\.$/;

/** The first sentence of a text. It never cuts inside a formula or after an abbreviation. */
export function gist(text: string): string {
  for (const end of text.matchAll(/[.!?]["”’)]*(?=\s+["“‘($\\]*[\p{Lu}\d$])/gu)) {
    const sentence = text.slice(0, end.index + end[0].length);
    const closed = sentence.replace(/\\\$/g, '').split('$').length % 2 === 1;
    if (closed && !ABBREVIATION.test(sentence)) return sentence;
  }
  return text;
}
