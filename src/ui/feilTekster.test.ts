import { describe, expect, it } from 'vitest';
import { feil, type Feil, type FeilData, type FeilKode } from '../domain/result';
import { FEIL_TEKSTER, feilTekst, withText } from './feilTekster';

/** What each code with numbers is tried with: every one of them, or this does not compile. */
const DATA: { [K in FeilKode as object extends FeilData[K] ? never : K]: FeilData[K] } = {
  'nabo-print': { avstand: 1 },
  'tilbehør-feil-side': { hva: 'Hylle' },
  'tilbehør-i-åpning': { hva: 'Hylle' },
  'tilbehør-på-gjerde': { hva: 'Hylle' },
  'tilbehør-delmodul': { hva: 'Hylle' },
  'hylle-over-topp': { høyst: 2400 },
  'hylle-for-nær': { lysmål: 100 },
  'hylle-for-nær-hjørne': { lysmål: 100 },
  'felt-hyller-for-nær': { lysmål: 100 },
  'tekstil-for-kort': { min: 0.5 },
  'tekstildør-vegg-for-kort': { min: 0.5 },
  'tekstildør-vegg-for-lav': { høyde: 2.54 },
  'fil-nyere': { versjon: 13, støttet: 12 },
  'fil-for-gammel': { versjon: 8 },
  'fil-migrering': { versjon: 9, melding: 'feil' },
  'variant-ugyldig': { nr: 1 },
  'variant-mangler-navn': { variant: 'A' },
  'variant-standstørrelse': { variant: 'A' },
  'variant-gulv': { variant: 'A' },
  'variant-mangler-liste': { variant: 'A', liste: 'walls' },
  'variant-ting-ugyldig': { variant: 'A', ting: 'vegg 1' },
  'variant-ting-mangler-id': { variant: 'A', ting: 'vegg 1' },
  'variant-ting-punkt': { variant: 'A', ting: 'vegg 1' },
  'variant-ting-plassering': { variant: 'A', ting: 'objekt 1' },
  'variant-ting-ukjent-type': { variant: 'A', ting: 'objekt 1' },
  'variant-ting-seksjoner': { variant: 'A', ting: 'objekt 1' },
  'variant-telt-vare': { variant: 'A', nr: 1 },
  'katalog-endringer-ubrukelige': { antall: 2 },
  'skisse-motiver-utelatt': { motiver: 'Logo' },
  'kostgrunnlag-ulest': { grunn: 'Ukjent filversjon' },
  'historikk-versjoner-ulest': { antall: 1 },
};

describe('feilTekster', () => {
  it('every code has a text, and the text says all it needs', () => {
    for (const kode of Object.keys(FEIL_TEKSTER) as FeilKode[]) {
      const t = feilTekst({ kode, ...(DATA as Record<string, object>)[kode] } as Feil);
      expect(t, kode).toMatch(/^\S/);
      expect(t, kode).not.toMatch(/undefined|NaN|\[object/);
    }
  });

  it('numbers are said as before: metres with a decimal comma, mm whole', () => {
    expect(feilTekst(feil('tekstil-for-kort', { min: 0.5 }))).toBe('Tekstilveggen må være minst 0,5 m');
    expect(feilTekst(feil('tekstildør-vegg-for-kort', { min: 0.5 }))).toBe(
      'Tekstilveggen er for kort til en dør · tekstilveggen må være minst 0,5 m på hver side',
    );
    expect(feilTekst(feil('tekstildør-vegg-for-lav', { høyde: 2.54 }))).toBe('En tekstildør trenger en vegg på minst 2,54 m');
    expect(feilTekst(feil('nabo-print', { avstand: 1 }))).toBe('Mot naboen: ingen print eller dekal nærmere standgrensen enn 1 m');
    expect(feilTekst(feil('hylle-for-nær', { lysmål: 100 }))).toBe('For nær en annen hylle · minst 100 mm lysmål');
    expect(feilTekst(feil('tilbehør-på-gjerde', { hva: 'Heng' }))).toBe('Heng står ikke på gjerde');
  });

  it('none is none, and a result passes on with its refusal in words', () => {
    expect(feilTekst(null)).toBeNull();
    expect(withText({ error: feil('disk-ukjent') })).toEqual({ error: 'Ukjent disk' });
    const ok = { v: 1 };
    expect(withText(ok)).toBe(ok);
  });
});
