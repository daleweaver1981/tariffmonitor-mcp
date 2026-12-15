import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { proposedNote, proposedFor } from '../src/proposed301.js';
test('14 economies, EU members share the EU notice, others get nothing', () => {
  for (const c of 'MY ID VN SG CH BD CN IN JP TH KR TW KH DE FR IE'.split(' ')) assert.match(proposedNote(c), /^Proposed, not included in the total above/, c);
  for (const c of ['MX', 'CA', 'GB', 'BR', '', null]) assert.equal(proposedNote(c), '');
  assert.equal(proposedFor('DE')[1], '2026-24543');
});
test('figures match the notices', () => {
  assert.match(proposedNote('CN'), /up to 20% on goods of China, net of the Section 301 forced-labor duty, or up to 40%.*up to 10% on goods in its Annex A.*2026-24549/);
  assert.match(proposedNote('VN'), /up to 35% on goods of Vietnam/); assert.doesNotMatch(proposedNote('VN'), /or up to/); assert.match(proposedNote('KR'), /up to 15%.*or up to 25%/);
});
test('calculate_tariff prints the note', () => assert.match(readFileSync(new URL('../src/tools.js', import.meta.url), 'utf8'), /proposedNote\(country\)/));

test('the note stops calling January dates upcoming once they have passed', () => {
  assert.match(proposedNote('VN', '2026-12-20'), /comments are due 5 Jan 2027/);
  assert.doesNotMatch(proposedNote('VN', '2027-02-01'), /are due|hearings begin/);
});
