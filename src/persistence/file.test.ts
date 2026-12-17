import { openingsOf } from '../domain/doorList';
import { describe, expect, it } from 'vitest';
import { r2, r3 } from '../calc/referenceStands';
import { createProject, fillFloor } from '../domain/variant';
import { newSketch, parse, serialize, VERSION, type Sketch } from './file';
import { MIN_VERSION } from './migrations';
import { wallTextiles } from '../domain/textile/mounts';
import { rooms } from '../domain/areas';
// The example sketch with rooms as version 10 saved it (src/test/fixtures/03-rom.json before 11.12.2026)
import ROM from './v10-rom.fixture.json?raw';
import { feilTekst } from '../ui/feilTekster';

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
  it('keeps the code of the grunnlag the quote was saved with; one that is not a text is left out, an old file has none', () => {
    const s = sketch();
    const saved = { ...s, project: { ...s.project, grunnlag: 'ab12-cd34-ef56' } };
    expect(parse(serialize(saved))).toEqual({ ok: true, sketch: saved });
    const f = JSON.parse(serialize(s));
    const odd = parse(JSON.stringify({ ...f, prosjekt: { ...f.prosjekt, grunnlag: 42 } }));
    expect(odd.ok && odd.sketch.project).toEqual(s.project);
    expect(odd.ok && 'grunnlag' in odd.sketch.project).toBe(false);
  });
  it('refuses a newer version with an explanation', () => {
    const f = JSON.parse(serialize(sketch()));
    const res = parse(JSON.stringify({ ...f, versjon: VERSION + 1 }));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(feilTekst(res.error)).toMatch(/nyere versjon/);
  });
  it('refuses an older version with an explanation', () => {
    const f = JSON.parse(serialize(sketch()));
    const res = parse(JSON.stringify({ ...f, versjon: MIN_VERSION - 1 }));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(feilTekst(res.error)).toMatch(/eldre versjon/);
  });
  it('opens version 9: textile doors stored on a run end become sections of their own (Byggeregel X21, 8.12.2026)', () => {
    const f = JSON.parse(serialize(sketch()));
    const old = {
      ...f.varianter[0],
      rooms: [],
      textiles: [
        { id: 'f1', from: [1, 2], to: [2, 2], b: { fill: 'none' }, doors: [{ end: 'to', swing: -1, hinge: -1 }] },
        { id: 'f2', from: [3, 2], to: [4, 2] },
        // At a run's start the side was counted along the run: here the left of the door's way
        { id: 's1', from: [6, 2], to: [8, 2], doors: [{ end: 'from', swing: -1 }] },
      ],
      freeDoors: [{ id: 'td1', from: [1, 4], to: [2, 4] }],
      textileRooms: [{ id: 'tr1', door: 'f1:to', side: -1 }],
    };
    const res = parse(JSON.stringify({ ...f, versjon: 9, varianter: [old] }));
    if (!res.ok) throw new Error(res.error.kode);
    const [v] = res.sketch.variants;
    expect(v.textiles.every((t) => !('doors' in t))).toBe(true);
    expect('freeDoors' in v).toBe(false);
    expect(v.textileDoors).toEqual([
      { id: 'td1', from: [2, 2], to: [3, 2], swing: -1, hinge: -1, b: { fill: 'none' } },
      { id: 'td2', from: [6, 2], to: [5, 2], swing: 1 },
      { id: 'td3', from: [1, 4], to: [2, 4] },
    ]);
    expect(v.rooms).toEqual([{ id: 'tr1', door: 'td1', side: -1 }]);
  });
  it('opens version 10: a room of system walls becomes ordinary walls, and a room again by its door (Byggeregel R1, 11.12.2026)', () => {
    const res = parse(ROM);
    if (!res.ok) throw new Error(res.error.kode);
    const [v] = res.sketch.variants;
    expect(v.walls.every((w) => !('room' in w))).toBe(true);
    // The L room's sides on the stand walls are not drawn twice: only its four inner sides
    expect(v.walls.filter((w) => !w.id.startsWith('side-')).map((w) => [w.from, w.to])).toEqual([
      [
        [3, 0],
        [3, 1],
      ],
      [
        [3, 1],
        [2, 1],
      ],
      [
        [2, 1],
        [2, 3],
      ],
      [
        [2, 3],
        [0, 3],
      ],
      [
        [8, 2],
        [6, 2],
      ],
      [
        [6, 2],
        [6, 0],
      ],
    ]);
    expect(rooms(v).map((r) => [r.room.id, r.room.label, r.room.door, r.area.outline])).toEqual([
      [
        'L',
        undefined,
        'o1',
        [
          [0, 0],
          [3, 0],
          [3, 1],
          [2, 1],
          [2, 3],
          [0, 3],
        ],
      ],
      [
        'rom1',
        'Rom',
        'o2',
        [
          [6, 0],
          [8, 0],
          [8, 2],
          [6, 2],
        ],
      ],
    ]);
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
