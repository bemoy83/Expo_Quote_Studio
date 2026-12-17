// What is read from a file is checked before the app uses it (persistence/guards.ts, parse in file.ts).
import { describe, expect, it } from 'vitest';
import { r2 } from '../calc/referenceStands';
import { newSketch, parse, serialize } from './file';
import { motifBackground, safeMotifSrc } from './guards';
import { SAMPLE_MOTIFS } from '../ui/motifs';
import { feilTekst } from '../ui/feilTekster';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
/** A sketch file as text, with the first variant and the own motifs changed. */
const fileWith = (variant: (v: Record<string, unknown>) => Record<string, unknown>, motifs: unknown[] = []) => {
  const f = JSON.parse(serialize({ ...newSketch(), variants: [r2()] }));
  return JSON.stringify({ ...f, varianter: [variant(f.varianter[0])], egneMotiver: motifs });
};

describe('sketch file elements', () => {
  it('a wall with a point that is not a number is refused, naming variant and wall', () => {
    // NaN is written as null in JSON
    const text = fileWith((v) => ({ ...v, walls: [...(v.walls as unknown[]), { id: 'wx', from: [Number.NaN, 0], to: [1, 0] }] }));
    const res = parse(text);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(feilTekst(res.error)).toMatch(/^Variant A: vegg \d+ har ugyldig punkt\.$/);
  });
  it('an element without an id, or a list that is not a list, is refused', () => {
    const noId = parse(fileWith((v) => ({ ...v, doors: [{ from: [0, 0], to: [1, 0], product: '5000' }] })));
    expect(noId.ok || feilTekst(noId.error)).toMatch(/dør 1 mangler id/);
    const notList = parse(fileWith((v) => ({ ...v, objects: 'stol' })));
    expect(notList.ok || feilTekst(notList.error)).toMatch(/listen objects mangler/);
  });
  it('furniture must stand somewhere, counted items must have a number', () => {
    const at = parse(fileWith((v) => ({ ...v, objects: [{ id: 'o1', product: '5276', x: 'a', y: 1 }] })));
    expect(at.ok || feilTekst(at.error)).toMatch(/objekt 1 har ugyldig plassering/);
    const qty = parse(fileWith((v) => ({ ...v, counted: [{ product: '7000', qty: null }] })));
    expect(qty.ok || feilTekst(qty.error)).toMatch(/telt vare 1 er ugyldig/);
  });
  it('a broken stand size is refused', () => {
    const res = parse(fileWith((v) => ({ ...v, stand: { ...(v.stand as object), width: -3 } })));
    expect(res.ok || feilTekst(res.error)).toMatch(/standen har ugyldig størrelse/);
  });
});

describe('own motifs', () => {
  it('a png or jpeg opens', () => {
    const res = parse(fileWith((v) => v, [{ id: 'm1', name: 'Logo', ratio: 2, src: PNG }]));
    expect(res.ok && res.sketch.motifs).toHaveLength(1);
    expect(res.ok && res.dropped).toBeFalsy();
  });
  it('a javascript: link, an svg, a quote in the url or a bad ratio is left out, and the rest opens', () => {
    const bad = [
      { id: 'a', name: 'Lenke', ratio: 1, src: 'javascript:alert(1)' },
      { id: 'b', name: 'Svg', ratio: 1, src: 'data:image/svg+xml;utf8,<svg onload="x"/>' },
      { id: 'c', name: 'Sitat', ratio: 1, src: 'data:image/png;base64,AA");background:url("https://x' },
      { id: 'd', name: 'Forhold', ratio: 0, src: PNG },
      'ikke et motiv',
    ];
    const res = parse(fileWith((v) => v, [...bad, { id: 'm1', name: 'Logo', ratio: 2, src: PNG }]));
    if (!res.ok) throw new Error(res.error.kode);
    expect(res.sketch.motifs.map((m) => m.id)).toEqual(['m1']);
    expect(res.dropped).toEqual(['Lenke', 'Svg', 'Sitat', 'Forhold', 'motiv 5']);
  });
  it('only safe sources become a CSS url; the app’s own svg samples still do', () => {
    expect(SAMPLE_MOTIFS.every((m) => safeMotifSrc(m.src))).toBe(true);
    expect(motifBackground({ id: 'x', name: 'x', ratio: 1, src: PNG })).toContain('url("data:image/png');
    expect(motifBackground({ id: 'x', name: 'x', ratio: 1, src: 'x");color:red;("' })).toBeUndefined();
  });
});
