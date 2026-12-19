import { RULES } from '../rules/rules';
import { describe, expect, it } from 'vitest';
import { EXAMPLE_BASIS as B, parseBasis, readStatus } from './basis';
import { basisFields, withValues } from './fields';
import { readSheet, toSheet } from './sheet';

describe('skjema for økonomi', () => {
  const fields = basisFields(B, RULES);

  it('writes one row per number, shares as percent with a decimal comma', () => {
    const text = toSheet(fields);
    const lines = text
      .replace(/^\uFEFF/, '')
      .trim()
      .split('\r\n');
    expect(lines[0]).toBe('Sti;Eier;Gruppe;Tall;Enhet;Verdi;Status;Kilde;Satt av;Dato;Anbefalt;Lenke');
    expect(lines.length).toBe(fields.length + 1);
    const aga = lines.find((l) => l.startsWith('parametere.labour.employerTax;'))!;
    expect(aga).toContain(';14,1;anbefalt;');
    expect(aga).toContain('https://www.skatteetaten.no/');
  });

  it('a sheet read back unchanged gives no changes', () => {
    const r = readSheet(toSheet(fields), fields, '2026-12-17');
    expect(r.changes).toEqual([]);
    expect(r.unknown).toEqual([]);
    expect(r.bad).toEqual([]);
  });

  it('filled in: new values become changes with status, source and name, saved the way an edit is', () => {
    const text = [
      'Sti;Verdi;Status;Kilde;Satt av',
      'parametere.labour.billableShare;78;fastsatt;Timer på ordre 2026;Kari, økonomi',
      'parametere.indirect;"12,5";;Regnskap 2025;',
      'parametere.nope;1;;;',
      'parametere.owned.interest;fem;;;',
    ].join('\n');
    const r = readSheet(text, fields, '2026-12-17');
    expect(r.unknown).toEqual(['parametere.nope']);
    expect(r.bad[0]).toMatch(/interest/);
    expect(r.changes.map((c) => [c.field.path, c.value, c.note.status])).toEqual([
      ['parametere.labour.billableShare', 0.78, 'fastsatt'],
      ['parametere.indirect', 0.125, 'fastsatt'],
    ]);
    const saved = withValues(B, r.changes, { version: '2026-12 A', date: '2026-12-17' });
    if (!saved.ok) throw new Error(saved.error);
    const f = basisFields(saved.basis, RULES).find((x) => x.path === 'parametere.labour.billableShare')!;
    expect(f).toMatchObject({ value: 0.78, status: 'fastsatt', source: 'Timer på ordre 2026', by: 'Kari, økonomi', own: true });
  });

  it('a sheet without Sti and Verdi is refused', () => {
    expect(readSheet('a;b\n1;2', fields, '2026-12-17').bad[0]).toMatch(/Sti og Verdi/);
  });
});

describe('statuses from before 17.12.2026', () => {
  it("are read as today's: Bjørn = fastsatt, forslag and eksempel = plassholder", () => {
    expect(readStatus('Bjørn')).toBe('fastsatt');
    expect(readStatus('forslag')).toBe('plassholder');
    expect(readStatus('eksempel')).toBe('plassholder');
    expect(readStatus('anbefalt')).toBe('anbefalt');
    expect(readStatus('tull')).toBeUndefined();
    const r = parseBasis(
      JSON.stringify({
        format: 'kostgrunnlag',
        versjon: 2,
        kostversjon: '2026-11 A',
        dato: '2026-11-07',
        parametere: { indirect: 0.12 },
        merknader: { 'parametere.indirect': { status: 'Bjørn', kilde: 'Regnskap' } },
      }),
    );
    if (!r.ok) throw new Error(r.error);
    expect(basisFields(r.basis, RULES).find((f) => f.path === 'parametere.indirect')).toMatchObject({ status: 'fastsatt', value: 0.12 });
  });

  it('a version 2 file from before the new numbers reads with them as placeholders, costing the same', () => {
    const r = parseBasis(
      JSON.stringify({
        format: 'kostgrunnlag',
        versjon: 2,
        kostversjon: '2026-11 A',
        dato: '2026-11-07',
        parametere: { owned: { groups: { profile: { lifetimeYears: 3, usesPerYear: 7 } } }, labour: { baseRate: 400 } },
      }),
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.basis.params.owned.groups.profile).toMatchObject({ lifetimeYears: 3, residual: 0, upkeep: 0, storage: 0 });
    expect(r.basis.params.labour).toMatchObject({ baseRate: 400, wage: 0 });
    expect(r.basis.fromExample).toContain('parametere.owned.groups.profile.residual');
  });
});
