# Arkitektur: lagene og hvem som bygger standen

To regler holder koden ryddig når den vokser. Begge er testet, så de ikke glir ut.

## 1. Kalkylen bygger standen én gang

Bjørn 28.11.2026: standen bygges én gang, av kalkylen. Plan, veggriss, 3D, tilbud og arbeidsordre leser det kalkylen har
bygget (`CalcResult`, `calc/built.ts`) og regner aldri en byggeregel ut på nytt. Da kan ikke tegningen og kalkylen vise
to forskjellige stander.

## 2. Lagene

Hver mappe i `src/` har en fast plass i en rekke. En fil kan importere fra sitt eget lag og lagene under, aldri fra et lag
over. Laveste først:

| # | Mappe | Hva |
| --- | --- | --- |
| 1 | `foga/` | Systemet slik Foga leverer det: profiler, noder, koblinger, deler, oppskrifter, snitt, disk og plater |
| 2 | `rules/` | Mål og regler (`RULES`): rutenett, høyder, støtte, tekstil |
| 3 | `domain/` | Datatypene og rene funksjoner som tegner og endrer en variant |
| 4 | `catalog/` | Produktlisten og oppslag i den |
| 5 | `cost/` | Kostmotoren: hva en ting koster å eie og montere |
| 6 | `pricing/` | Prismodellen: hva den selges for, fra kost |
| 7 | `calc/` | Kalkylen: bygger standen og regner linjer, stykkliste og produksjon |
| 8 | `persistence/` | Filformat, migreringer og lagring i nettleseren |
| 9 | `state/` | Angre og historikk |
| 10 | `ui/` | Skjermen. `main.tsx` og testhjelperne i `test/` står over alt |

Hvorfor: en import oppover gjør at to lag avhenger av hverandre, og da kan ingen av dem endres eller testes for seg. Det
er også slik importsykluser oppstår (den samme testen stopper dem).

Bare importer som virker når appen kjører, telles. `import type` forsvinner i bygget og kan ikke binde lagene.

## Kjente brudd

`ALLOWED_UP` i `src/test/imports.test.ts` er listen over importer oppover som finnes i dag. Den kan bare krympe:

- En ny import oppover får testen til å feile.
- En linje i listen som ikke lenger skjer, får også testen til å feile. Den tas ut i samme PR som retter bruddet.

17 brudd 17.12.2026. De rettes i PR 7 (delplan C) ved å flytte koden dit den hører hjemme, ikke ved å gjøre listen
lengre:

- Foga-motoren (`foga/engine.ts`, `foga/fromVariant.ts`) leser kalkylen og domenet: den hører til i kalkylen
  (`calc/bom/`).
- Tekstilhjelperne i domenet (`fixings.ts`, `asBuilt.ts`) henter små hjelpere fra kalkylen: hjelperne flyttes ned til
  `foga/`.
- `domain/variant.ts` henter standardprisen for teppe, `domain/faces.ts` dør og forheng fra katalogen, og
  `catalog/edits.ts` CSV-tekst fra lagringen.
- `foga/recipes.ts` leser reglene. Den blir stående til reglene blir et grunnlag som sendes inn (delplan D).

## Slik rettes et brudd

1. Finn hva filen henter oppover. Ofte er det en liten hjelper som hører hjemme lenger ned, eller filen selv hører hjemme
   lenger opp.
2. Flytt det som er feil plassert, med `git mv` når det er en hel fil, så historikken følger med.
3. Ta linjen ut av `ALLOWED_UP` og kjør `src/test/imports.test.ts`.
