// The text the user reads for each refusal the domain gives (domain/result.ts): one place for every such text, so a
// rule says only what went wrong. The texts are the ones the rules used to write themselves, word for word.
import type { Feil, FeilData, FeilKode, Result } from '../domain/result'

/** A length in metres as the texts show it: decimal comma. */
const m = (x: number) => `${String(x).replace('.', ',')} m`
const tooShort = (min: number) => `Tekstilveggen må være minst ${m(min)}`
const gap = (mm: number) => `minst ${mm} mm lysmål`

type Texts = { [K in FeilKode]: (d: FeilData[K]) => string }

export const FEIL_TEKSTER: Texts = {
  'ingen-vegg': () => 'Ingen vegg her',
  'vegg-ikke-hevet': () => 'Veggen er ikke hevet',
  'nabo-print': (d) => `Mot naboen: ingen print eller dekal nærmere standgrensen enn ${m(d.avstand)}`,
  'folie-på-åpning': () => 'Folie kan ikke ligge på en åpning',
  'felt-dekket-av-tekstil': () => 'Feltet er dekket av en tekstilvegg',
  'tilbehør-feil-side': (d) => `${d.hva} kan ikke stå på denne siden av veggen`,
  'tilbehør-i-åpning': (d) => `${d.hva} kan ikke stå i en åpning`,
  'tilbehør-på-gjerde': (d) => `${d.hva} står ikke på gjerde`,
  'tilbehør-delmodul': (d) => `${d.hva} står bare i hele moduler`,
  'tekstil-holder-feltet': () => 'Tekstilveggen holder feltet eller stolpen',
  'kanal-opptatt': () => 'Stolpen har ikke ledig kanal mot denne siden',
  'dør-i-standvegg': () => 'Dører og forheng kan ikke stå i standveggen',
  'dør-delmodul': () => 'Dører og forheng står bare i hele moduler',
  'dør-lav-vegg': () => 'Dører og forheng står ikke i lav vegg',
  'dør-slagrom': () => 'Døren trenger 1 m² fri gulvflate på siden den slår til',
  'drager-lav-vegg': () => 'Takdrager ligger på stolper i full høyde',
  'drager-skrå': () => 'Takdrageren må gå rett langs rutenettet',
  'drager-utenfor-standen': () => 'Takdrageren må stå innenfor standen',
  'drager-for-kort': () => 'Takdrageren må være minst en halv meter',
  'drager-langs-vegg': () => 'Takdrageren kan ikke gå langs en vegg',
  'drager-finnes': () => 'Det går allerede en takdrager her',
  'hylle-ingen-felt': () => 'Ingen felt på denne siden kan ta hylle',
  'hylle-side-full': () => 'Ingen plass til flere hyller på denne siden',
  'hylle-felt-fullt': () => 'Ingen plass til flere hyller i feltet',
  'hylle-over-topp': (d) => `Over veggens topp · høyst ${d.høyst} mm`,
  'hylle-finnes': () => 'Hylle her fra før',
  'hylle-for-nær': (d) => `For nær en annen hylle · ${gap(d.lysmål)}`,
  'hylle-for-nær-hjørne': (d) => `For nær hyllen på naboveggen i hjørnet · ${gap(d.lysmål)}`,
  'felt-hyller-for-nær': (d) => `Feltet har hyller som står for nær · ${gap(d.lysmål)}`,
  'hylle-to-hjørner': () => 'Hylle mellom to hjørner kommer senere',
  'hylle-hjørne-lav-vegg': () => 'Hjørnehylle på lav vegg er ikke bygget ennå',
  'hylle-hjørne-nabo': () => 'Naboveggen i hjørnet kan ikke ta 01-skinne',
  'hylle-finnes-ikke': () => 'Fant ikke hyllen',
  'disk-ikke-plass': () => 'Ikke plass til disken her',
  'disk-over-seg-selv': () => 'Disken kan ikke gå over seg selv',
  'disk-del-løs': () => 'En del ville stått løst',
  'disk-ukjent': () => 'Ukjent disk',
  'disk-finnes-ikke': () => 'Disken finnes ikke',
  'disk-minste': () => 'Minste disk er 250 × 250',
  'disker-ikke-inntil': () => 'Diskene står ikke inntil hverandre',
  'skjøt-ikke-alene': () => 'Skjøten deler ikke disken alene: bryt også skjøten ved siden av',
  'disk-side-åpen': () => 'Siden er åpen eller har skyvedør: tekstilveggen kan ikke stå over en åpning',
  'disk-side-har-tekstil': () => 'Siden har tekstilvegg fra før',
  'rom-ikke-plass': () => 'Rommet får ikke plass slik',
  'tekstil-for-kort': (d) => tooShort(d.min),
  'tekstil-finnes-ikke': () => 'Tekstilveggen finnes ikke',
  'tekstil-i-systemvegg': () => 'Tekstilveggen står i systemveggen · dra den inntil for å montere den på veggen',
  'tekstil-vegg-ender-midt-på': () => 'En systemvegg kan ikke ende midt på en tekstilvegg · endestolpen står i rammen',
  'tekstil-gjennom-systemvegg': () => 'Tekstilveggen kan ikke stå gjennom en systemvegg',
  'tekstil-fot-mot-fot': () => 'Fotplatene treffer justeringsføttene på systemveggen · nærmere veggen monteres den på veggen',
  'tekstil-døråpning-i-veien': () => 'Døråpningen i tekstilveggen er i veien',
  'tekstil-oppå-hverandre': () => 'Tekstilvegger kan ikke stå oppå hverandre',
  'tekstil-ende-mot-ende': () => 'Tekstilvegger kan bare møtes ende mot ende i et hjørne',
  'tekstil-dra-strek': () => 'Dra en strek for å tegne tekstilveggen',
  'tekstil-rett': () => 'Tekstilvegger tegnes rett, langs rutenettet',
  'tekstil-for-lang-å-snu': () => 'Tekstilveggen er for lang til å snus på standen',
  'tekstil-utenfor-standen': () => 'Tekstilveggen må stå på standen',
  'tekstil-ingen-veggflate': () => 'Ingen ledig veggflate her',
  'tekstil-ikke-plass-flate': () => 'Ikke plass til tekstilveggen her: en åpning, en vegg, en annen ramme eller gangen er i veien',
  'tekstil-kan-ikke-strekkes': () => 'Tekstilveggen kan ikke gå dit: en åpning, en vegg som møter flaten, en annen ramme eller gangen er i veien',
  'tekstil-ikke-plass-langs-veggen': () => 'Ikke plass til tekstilveggen langs veggen her',
  'tekstiler-ikke-plass-på-veggen': () => 'Ikke plass til tekstilveggene på veggen her',
  'feste-ingen-stolpe': () => 'Tekstilveggen når ikke over noen stolpe på veggen',
  'feste-for-få-stolper': () => 'Tekstilveggen når ikke over nok stolper til å festes',
  'feste-for-få-stolper-uten-fot': () => 'Tekstilveggen når ikke over nok stolper til å festes, og det er ikke plass til en fotplate',
  'feste-stikker-ut': () => 'Tekstilveggen stikker for langt ut forbi stolpen den er festet til',
  'feste-for-langt-mellom': () => 'For langt mellom stolpene tekstilveggen kan festes til',
  'fotplate-mot-endefot': () => 'Fotplaten treffer justeringsfoten på veggens endestolpe',
  'tekstildør-ingen-karm': () => 'Døren har ingen karm å henge i her',
  'tekstildør-i-fri-vegg': () => 'Døren settes i en frittstående tekstilvegg',
  'tekstildør-vegg-for-kort': (d) => `Tekstilveggen er for kort til en dør · ${tooShort(d.min).toLowerCase()} på hver side`,
  'tekstildør-vegg-for-lav': (d) => `En tekstildør trenger en vegg på minst ${m(d.høyde)}`,
  'tekstildør-ikke-plass': () => 'Døren får ikke plass her',
  'tekstildør-ved-enden': () => 'Døren settes ved enden av en frittstående tekstilvegg',
  'tekstildør-i-åpning': () => 'Døren settes i en åpning mellom to tekstilvegger',
}

/** The text for refusal `f`; none for none. */
export function feilTekst(f: Feil): string
export function feilTekst(f: Feil | null | undefined): string | null
export function feilTekst(f: Feil | null | undefined): string | null {
  return f ? (FEIL_TEKSTER[f.kode] as (d: Feil) => string)(f) : null
}

/** A domain result as the ui passes it on: its refusal said in words. */
export const withText = <T extends object>(r: Result<T>): T | { error: string } => ('error' in r ? { error: feilTekst(r.error) } : r)
