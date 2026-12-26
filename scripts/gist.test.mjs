import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { gist } from '../src/lib/gist.ts';

const cases = [
  ['One result. Another result.', 'One result.'],
  ['Accuracy rises to 3.5% at 4 K. It then falls.', 'Accuracy rises to 3.5% at 4 K.'],
  ['It beats rivals, e.g. GPT, vs. Claude. More text.', 'It beats rivals, e.g. GPT, vs. Claude.'],
  ['Follows Kresse et al. Results agree. More.', 'Follows Kresse et al. Results agree.'],
  ['We bound $f(x. Y)$ from above. Then below.', 'We bound $f(x. Y)$ from above.'],
  ['It costs \\$3. Others cost more.', 'It costs \\$3.'],
  ['As J. Smith showed, it works. More.', 'As J. Smith showed, it works.'],
  ['Only one sentence.', 'Only one sentence.'],
];
for (const [text, expected] of cases) test(`gist: ${text}`, () => assert.equal(gist(text), expected));

test('every pick of every edition gives a whole sentence of its summary', () => {
  const root = new URL('../data/editions/', import.meta.url);
  for (const file of readdirSync(root)) {
    const { picks, papers } = JSON.parse(readFileSync(new URL(file, root), 'utf8'));
    for (const { arxiv_id, summary } of papers.filter((p) => picks.includes(p.arxiv_id) && p.summary)) {
      const line = gist(summary);
      assert.ok(summary.startsWith(line) && /[.!?]["”’)]*$/.test(line), `${arxiv_id}: ${line}`);
    }
  }
});
