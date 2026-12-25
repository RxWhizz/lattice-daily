import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mathText, plain, tex, unit } from '../src/lib/tex.ts';

const cases = [
  ['ZrTe$_3$ at 10$^{-3}$ and $1.5^\\circ$', 'ZrTe₃ at 10⁻³ and 1.5°'],
  ['CdSe$_{0.06}$Te$_{0.94}$', 'CdSe0.06Te0.94'],
  ['CaFeO\\(_2\\) and \\(O(\\sqrt{N})\\)', 'CaFeO₂ and O(√N)'],
  ['$Pm\\bar{3}m$', 'Pm-3m'],
  ['$\\lambda \\times \\frac{a+b}{2}$', 'λ×(a+b)/2'],
  ['about 15\\,meV, J. Am.\\ Chem.', 'about 15\u202fmeV, J. Am. Chem.'],
  ['a task \\citep[see;][]{who2024long} to', 'a task to'],
  ['Our procedure, \\method, and \\rev{new words}.', 'Our procedure, method, and new words.'],
  ['a set {128, 256} of {100} planes. {Our tests agree.}', 'a set {128, 256} of {100} planes. Our tests agree.'],
  ['reaching \\$3.24 (vs. \\$18.00), 5\\%', 'reaching $3.24 (vs. $18.00), 5%'],
  ['(Ω cm)^-1, 10^-3 but Pass^1 and last_loop', '(Ω cm)⁻¹, 10⁻³ but Pass^1 and last_loop'],
  ["`hidden' and ``quoted''", '‘hidden’ and "quoted"'],
];
for (const [source, expected] of cases)
  test(`plain: ${source}`, () => assert.equal(plain(source), expected));

test('pages carry no copy of the source and stay escaped', () => {
  const html = tex('ZrO$_2$ <script>alert(1)</script> $x<y$');
  assert.match(html, /<math/);
  assert.doesNotMatch(html, /annotation|<script|\$/);
});
test('search reads subscripts as ordinary digits', () =>
  assert.equal(mathText(tex('$\\mathrm{ZrO}_2$'), true).replace(/<[^>]+>/g, ''), 'ZrO2'));
test('units', () => assert.deepEqual(['10^6', 'cm^-1', 'm_0', '%'].map(unit), ['10⁶', 'cm⁻¹', 'm₀', '%']));
