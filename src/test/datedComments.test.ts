// Dated comments («Bjørn 28.11.2026: …») record when a rule was decided. Where one states a rule, the rule belongs in
// docs/byggeregler.md or a decision in docs/beslutninger/, with the code pointing there. This test counts them so the
// number can only go down: lower MAX when you move some, never raise it.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Lines in src/ with a dated «Bjørn» comment. 944 on 17.12.2026; the rest were moved 19.12.2026. The five left are
 *  the `kilde` texts in cost/fields.ts, which the Kostgrunnlag page shows as each number's source. */
const MAX = 5;
const DATED = /Bjørn \d{1,2}\.\d{1,2}(\.\d{4})?/;

const lines = (readdirSync('src', { recursive: true }) as string[])
  .filter((f) => /\.(tsx?|css)$/.test(f) && !f.endsWith('datedComments.test.ts'))
  .flatMap((f) => readFileSync(`src/${f}`, 'utf8').split('\n'))
  .filter((l) => DATED.test(l));

describe('dated comments', () => {
  it(`are no more than ${MAX}`, () => {
    expect(lines.length, 'nye daterte kommentarer: skriv regelen i byggeregler.md eller en beslutning, og pek dit').toBeLessThanOrEqual(MAX);
  });
});
