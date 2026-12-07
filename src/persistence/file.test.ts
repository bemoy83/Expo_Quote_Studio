import { openingsOf } from '../domain/doorList';
import { describe, expect, it } from 'vitest';
import { r2, r3 } from '../calc/referenceStands';
import { createProject, fillFloor } from '../domain/variant';
import { newSketch, parse, serialize, VERSION, type Sketch } from './file';
import { wallTextiles } from '../domain/textile/mounts';

const sketch = (): Sketch => {
  const project = createProject();
  project.fields[0].value = 'Nordlys AS';
  project.fields.push({ id: 'x1', name: 'Kontakt', value: 'Kari' });
  return {
    project,
    variants: [fillFloor(r2(), '5901'), { ...r3(), name: 'B' }],
    motifs: [{ id: 'm1', name: 'Logo', ratio: 3, src: 'data:image/png;base64,AAAA' }],
  };
};

describe('sketch file', () => {
  it('save then open gives the same sketch (acceptance criterion 2)', () => {
    const s = sketch();
    const res = parse(serialize(s));
    expect(res).toEqual({ ok: true, sketch: s });
  });
  it('refuses a newer version with an explanation', () => {
    const f = JSON.parse(serialize(sketch()));
    const res = parse(JSON.stringify({ ...f, versjon: VERSION + 1 }));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/nyere versjon/);
  });
  it('refuses an older version with an explanation', () => {
    const f = JSON.parse(serialize(sketch()));
    const res = parse(JSON.stringify({ ...f, versjon: VERSION - 2 }));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/eldre versjon/);
  });
  it('refuses version 6, where a textile wall on a system wall had an address on it (X13)', () => {
    const f = JSON.parse(serialize(sketch()));
    const res = parse(JSON.stringify({ ...f, versjon: 6 }));
    expect(res.ok).toBe(false);
  });
  it.each([
    ['not JSON', '{'],
    ['wrong format', JSON.stringify({ format: 'annet', versjon: VERSION })],
    ['no variants', JSON.stringify({ format: 'standskisse', versjon: VERSION, prosjekt: { fields: [] }, varianter: [] })],
    ['broken variant', JSON.stringify({ format: 'standskisse', versjon: VERSION, prosjekt: { fields: [] }, varianter: [{ name: 'A' }] })],
  ])('refuses %s', (_, text) => {
    expect(parse(text).ok).toBe(false);
  });
});

describe('new sketch', () => {
  it('is one empty variant A with blank customer fields and no own motifs', () => {
    const s = newSketch();
    expect(s.variants.map((v) => v.name)).toEqual(['A']);
    const [v] = s.variants;
    expect([v.objects, wallTextiles(v), v.foils, v.rooms, openingsOf(v)]).toEqual([[], [], [], [], []]);
    expect(v.floor.tiles).toEqual([]);
    expect(s.project.fields.every((f) => f.value === '')).toBe(true);
    expect(s.motifs).toEqual([]);
  });
  it('round-trips through the file format', () => {
    const s = newSketch();
    expect(parse(serialize(s))).toEqual({ ok: true, sketch: s });
  });
});
