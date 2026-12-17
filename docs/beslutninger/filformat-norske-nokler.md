# Filformatet beholder norske nøkler

17.12.2026. Godkjent av Bjørn som del av planen for kodekvalitet (delplan F, spørsmål 2, «Som anbefalt»).

## Beslutning

Skissefilen og kostgrunnlaget beholder de norske nøklene de har i dag: `format`, `versjon`, `prosjekt`, `varianter`,
`egneMotiver` i skissefilen (`persistence/file.ts`) og `kostversjon` i kostgrunnlaget. Innholdet under dem bruker
kodens engelske navn, slik det alltid har gjort.

## Hvorfor

- Å bytte dem gir en ny filversjon og en migrering uten noen gevinst for brukeren.
- Filene er lagret hos selgerne og sendt til kunder. Et navnebytte i formatet er en risiko for gamle filer, som
  migreringskjeden må bære for alltid.

## Konsekvenser

- Navneregelen i [ordliste.md](../ordliste.md) har et unntak for nøklene i filformatet.
- Et nytt felt i filen får et engelsk navn som resten av innholdet.
