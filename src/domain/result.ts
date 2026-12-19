// Why something was refused, as a code and the numbers its text needs (plan step 7, 12b). The domain says what went
// wrong; the words the user reads are made in one place, ui/feilTekster.ts. So a rule can be tested by its code, and a
// text can change without touching a rule.

/** What each code needs to be told: lengths in m or mm, as the text shows them, and the name of what was refused. */
export interface FeilData {
  // Walls and what stands in them
  'ingen-vegg': object;
  'vegg-ikke-hevet': object;
  'nabo-print': { avstand: number };
  'folie-på-åpning': object;
  'felt-dekket-av-tekstil': object;
  'tilbehør-feil-side': { hva: string };
  'tilbehør-i-åpning': { hva: string };
  'tilbehør-på-gjerde': { hva: string };
  'tilbehør-delmodul': { hva: string };
  'tekstil-holder-feltet': object;
  'kanal-opptatt': object;
  'dør-i-standvegg': object;
  'dør-delmodul': object;
  'dør-lav-vegg': object;
  'dør-slagrom': object;
  'drager-lav-vegg': object;
  'drager-skrå': object;
  'drager-utenfor-standen': object;
  'drager-for-kort': object;
  'drager-langs-vegg': object;
  'drager-finnes': object;
  // Shelves
  'hylle-ingen-felt': object;
  'hylle-side-full': object;
  'hylle-felt-fullt': object;
  'hylle-over-topp': { høyst: number };
  'hylle-finnes': object;
  'hylle-for-nær': { lysmål: number };
  'hylle-for-nær-hjørne': { lysmål: number };
  'felt-hyller-for-nær': { lysmål: number };
  'hylle-to-hjørner': object;
  'hylle-hjørne-lav-vegg': object;
  'hylle-hjørne-nabo': object;
  'hylle-finnes-ikke': object;
  // Counters and podiums
  'disk-ikke-plass': object;
  'disk-over-seg-selv': object;
  'disk-del-løs': object;
  'disk-ukjent': object;
  'disk-finnes-ikke': object;
  'disk-minste': object;
  'disker-ikke-inntil': object;
  'skjøt-ikke-alene': object;
  'disk-side-åpen': object;
  'disk-side-har-tekstil': object;
  'rom-ikke-plass': object;
  // Textile walls
  'tekstil-for-kort': { min: number };
  'tekstil-finnes-ikke': object;
  'tekstil-i-systemvegg': object;
  'tekstil-vegg-ender-midt-på': object;
  'tekstil-gjennom-systemvegg': object;
  'tekstil-fot-mot-fot': object;
  'tekstil-døråpning-i-veien': object;
  'tekstil-oppå-hverandre': object;
  'tekstil-ende-mot-ende': object;
  'tekstil-dra-strek': object;
  'tekstil-rett': object;
  'tekstil-for-lang-å-snu': object;
  'tekstil-utenfor-standen': object;
  'tekstil-ingen-veggflate': object;
  'tekstil-ikke-plass-flate': object;
  'tekstil-kan-ikke-strekkes': object;
  'tekstil-ikke-plass-langs-veggen': object;
  'tekstiler-ikke-plass-på-veggen': object;
  'feste-ingen-stolpe': object;
  'feste-for-få-stolper': object;
  'feste-for-få-stolper-uten-fot': object;
  'feste-stikker-ut': object;
  'feste-for-langt-mellom': object;
  'fotplate-mot-endefot': object;
  // Textile doors
  'tekstildør-ingen-karm': object;
  'tekstildør-i-fri-vegg': object;
  'tekstildør-vegg-for-kort': { min: number };
  'tekstildør-vegg-for-lav': { høyde: number };
  'tekstildør-ikke-plass': object;
  'tekstildør-ved-enden': object;
  'tekstildør-i-åpning': object;
  // Foot plates (F2)
  'fotplate-mot-støtteplate': object;
  'fotplate-mot-justeringsfot': object;
  'fotplate-mot-fotplate': object;
  // A sketch file that cannot be opened (persistence/file.ts, guards.ts)
  'fil-ikke-json': object;
  'fil-ikke-standskisse': object;
  'fil-mangler-versjon': object;
  'fil-nyere': { versjon: number; støttet: number };
  'fil-for-gammel': { versjon: number };
  'fil-mangler-prosjekt': object;
  'fil-ingen-varianter': object;
  'fil-motiver-ugyldige': object;
  'fil-migrering': { versjon: number; melding: string };
  'variant-ugyldig': { nr: number };
  'variant-mangler-navn': { variant: string };
  'variant-standstørrelse': { variant: string };
  'variant-gulv': { variant: string };
  'variant-mangler-liste': { variant: string; liste: string };
  'variant-ting-ugyldig': { variant: string; ting: string };
  'variant-ting-mangler-id': { variant: string; ting: string };
  'variant-ting-punkt': { variant: string; ting: string };
  'variant-ting-plassering': { variant: string; ting: string };
  'variant-ting-ukjent-type': { variant: string; ting: string };
  'variant-ting-seksjoner': { variant: string; ting: string };
  'variant-telt-vare': { variant: string; nr: number };
  // Text stored in the browser that cannot be used (persistence/storage.ts)
  'lager-ulest': object;
  'lager-ikke-json': object;
  'lager-ukjent-format': object;
  'katalog-endringer-ubrukelige': { antall: number };
  'skisse-motiver-utelatt': { motiver: string };
  'skisse-satt-til-side': object;
  'kostgrunnlag-ulest': { grunn: string };
  'historikk-versjoner-ulest': { antall: number };
}

export type FeilKode = keyof FeilData;

/** A refusal: its code and what its text needs. */
export type Feil = { [K in FeilKode]: { kode: K } & FeilData[K] }[FeilKode];

/** A result that may be refused: what was asked for, or why not. */
export type Result<T extends object> = T | { error: Feil };

/** The refusal with code `kode`; the numbers its text needs, when it needs any. */
export function feil<K extends FeilKode>(kode: K, ...data: object extends FeilData[K] ? [] : [FeilData[K]]): Feil {
  return { kode, ...data[0] } as Feil;
}

/** Whether a result was refused. */
export const refused = <T extends object>(r: Result<T>): r is { error: Feil } => 'error' in r;
