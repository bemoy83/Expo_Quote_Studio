// Byggeregel X2, X8, X9, X19 (Bjørn 29.11.2026): the rules never say two things. A changed side deduction or air on
// Kostgrunnlag › Regler changes every frame size downstream: frames at a post, the standard lengths, the 1 m foot rule.
import { describe, expect, it } from 'vitest';
import { production } from '../../calc/textile/production';
import { profileSize } from '../../foga/profiles';
import { metreGap, RECIPES, textileFrameOf } from '../../foga/recipes';
import { RULES, type Rules } from '../../rules/rules';
import { paintWalls } from '../edit';
import type { Variant } from '../types';
import { createVariant } from '../variant';
import { asBuilt } from './asBuilt';
import { drawTextile } from './brush';
import type { TextileStep } from './limits';
import { freeTextiles } from './mounts';

const withAir = (air: number): Rules => ({ ...RULES, textile: { ...RULES.textile, inFrame: { ...RULES.textile.inFrame, air } } });
// The rules before Bjørn 16.12.2026 (air 10), which the sketch's stored inset still follows (MOUNT_INSET)
const AIR10 = withAir(10);
const lone = (): Variant => paintWalls(createVariant('A', { width: 8, depth: 6, type: 'island' }), [2, 2], [3, 2]);
const draw = (v: Variant, a: [number, number], b: [number, number], step: TextileStep = 'metre') => {
  const r = drawTextile(v, RULES, a, b, { x: 2.5, y: 2.2 }, step);
  if ('error' in r) throw new Error(r.error.kode);
  return r.v;
};
const W = (v: Variant, rules: Rules) => production(v, rules, '').pieces.map((p) => p.W);

describe('a changed air moves every frame end that stops at a post, and nothing else', () => {
  it('a frame filling a 1 m span is 1000 − side − air: 960, with 10 mm air 970', () => {
    const v = draw(lone(), [2, 2], [3, 2]);
    expect(W(v, RULES)).toEqual([960]);
    expect(W(v, AIR10)).toEqual([970]);
  });

  it('a gross frame stands flush with the posts whatever the air: 1040', () => {
    const v = draw(lone(), [1, 2], [4, 2]);
    expect(W(v, RULES)).toEqual([1040]);
    expect(W(v, AIR10)).toEqual([1040]);
  });

  it('a frame past a free end moves only at its post; the end past the wall stays where it is drawn', () => {
    const v = draw(lone(), [2, 2], [4.5, 2], 'free');
    expect(W(v, RULES)).toEqual([2480]);
    // 5 mm longer at the post with 10 mm air
    expect(W(v, AIR10)).toEqual([2485]);
  });

  it('the sketch built with the rules its stored inset follows is unchanged; built twice it is the same', () => {
    const v = draw(lone(), [2, 2], [3, 2]);
    expect(asBuilt(v, AIR10)).toBe(v);
    const once = asBuilt(v, RULES);
    expect(once).not.toBe(v);
    expect(asBuilt(once, RULES)).toBe(once);
  });
});

describe('the standard sizes follow the same rules', () => {
  it('the whole-metre gap, the standard lengths and the 1 m foot rule are side + air', () => {
    expect(metreGap(RULES.textile.inFrame)).toBe(40);
    expect(RECIPES.textileFrame.standard).toContain(960);
    const s = AIR10.textile.inFrame;
    const r = textileFrameOf(s);
    expect(metreGap(s)).toBe(30);
    expect(r.feet.support.slack).toBe(30);
    expect(r.standard).toContain(970);
    expect(r.standard).not.toContain(960);
    // Gross is c/c + one profile, not the air
    expect(r.standard).toContain(1040);
    expect(textileFrameOf(RULES.textile.inFrame)).toBe(RECIPES.textileFrame);
  });

  it('a free-standing 1 m stroke is built 1000 − side − air long, whatever the air', () => {
    const v = createVariant('A', { width: 8, depth: 6, type: 'island' });
    const r = drawTextile(v, RULES, [2, 3], [3, 3], { x: 2.5, y: 3 }, 'metre');
    if ('error' in r) throw new Error(r.error.kode);
    // The pen stores the stroke; the calc stands each free end half the side deduction and air in (X8)
    const t = freeTextiles(r.v)[0];
    expect(Math.round(Math.hypot(t.to[0] - t.from[0], t.to[1] - t.from[1]) * 1000)).toBe(1000);
    expect(production(r.v, RULES, '').free.map((f) => f.length)).toEqual([960]);
    expect(production(r.v, AIR10, '').free.map((f) => f.length)).toEqual([970]);
  });

  it('the frame profile in the rules is the 43TX the frames are built of', () => {
    expect(RULES.textile.inFrame.prof).toBe(profileSize(RECIPES.textileFrame.profile).w);
  });
});
