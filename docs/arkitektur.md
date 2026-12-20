# Arkitektur: lagene og hvem som bygger standen

To regler holder koden ryddig når den vokser. Begge er testet, så de ikke glir ut.

Beslutningene bak denne oppbygningen står i [beslutninger/](beslutninger/): lagrekken, kalkylen bygger én gang, regler og
priser som data, og filformatet.

## 1. Kalkylen bygger standen én gang

Bjørn 28.11.2026: standen bygges én gang, av kalkylen. Plan, veggriss, 3D, tilbud og arbeidsordre leser det kalkylen har
bygget (`CalcResult`, `calc/built.ts`) og regner aldri en byggeregel ut på nytt. Da kan ikke tegningen og kalkylen vise
to forskjellige stander.

Det betyr i koden:

- Modulene leses fra `res.built.mods`, snittet til hver modul fra `res.built.sections` (vegg, overstykke, forheng) og
  tekstilrammene fra `res.built.textiles`. Plan, skuff, veggriss, tilbud, arbeidsordre og 3D kaller ikke
  `builtModules`, `wallSection`, `openingSection` eller `asBuilt` selv.
- Veggrisset (skuffen og arbeidsordren) tegner platene og feltene fra snittet: høydene fra seksjonen, og på tvers
  lysåpningen og platebredden kalkylen la i snittet (`ModuleSection.light`, `plateWidth`). `feltRect` legger et felt ut
  langs veggen. Print og dekaler legges med `felt` i `domain/faces.ts`, og en test holder de to like.
- 92LTX-hjørnestolpene leses fra `res.production.cornerAt` (`CornerPost`: punktet, høyden, beina og rammen), både i
  planen og i 3D.
- Tekstilene som skal produseres, leses fra `res.production`. Kalkylen kjenner ikke kunden, så tilbudet, trykklisten og
  arbeidsordren gir trykkfilene kundens navn når de viser dem (`textileRows(res.production, kunde)`), likt alle tre.
- Unntak: `ui/editor/plan/pointer/opening.ts` regner moduler for mellomtilstander mens en dør flyttes. De lagres aldri og har
  ingen kalkyle.
- Det appen trenger av kalkylen uten møbler (stolper, fotplater og gulv møblene skal holde seg unna) kommer fra
  `calc/standsOn.ts`, med hurtiglager mens bare møblene flyttes.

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

17 brudd 17.12.2026. PR 7 rettet 16 av dem ved å flytte koden dit den hører hjemme:

- Foga-motoren som teller en stand (`engine.ts`, `fromVariant.ts`) leste kalkylen og domenet: den ligger nå i
  `calc/bom/`. Det den delte med `foga/` (`BomSizes`, `moduleSpecOf`) ligger i `foga/structure.ts` og `foga/plates.ts`.
- Støtteregelen (`foga/supports.ts`) og `frameInset` (`foga/recipes.ts`) er flyttet ned fra kalkylen, så tekstilhjelperne
  i domenet henter dem nedenfra.
- `DOOR` og `CURTAIN` står i `domain/doorList.ts` (katalogen viser videre til dem), produktlisten som CSV i
  `persistence/csv.ts`, og `fillFloor` får prisene på rulleteppe som argument i stedet for å hente eksempelprisene.

Det siste, at `foga/recipes.ts` leste reglene (`RULES`) for tekstilrammens standardlengder, ble rettet 20.12.2026:
rammens systemverdier (sidetrekk, luft og profil) står i `foga/recipes.ts` som `FRAME_SYSTEM`, oppskriften bygges av
dem, og reglene henter standardverdiene derfra. Listen er tom.

## Slik rettes et brudd

1. Finn hva filen henter oppover. Ofte er det en liten hjelper som hører hjemme lenger ned, eller filen selv hører hjemme
   lenger opp.
2. Flytt det som er feil plassert, med `git mv` når det er en hel fil, så historikken følger med.
3. Ta linjen ut av `ALLOWED_UP` og kjør `src/test/imports.test.ts`.

## 3. Typen sier hva en ting er

En ting som er plassert i planen (`PlacedObject` i `domain/types.ts`) er enten et møbel (`Furniture`) eller en disk eller
et podium bygget av seksjoner (`Podium`). Feltet `kind` sier hvilken, og bare `Podium` har `sections`. Koden spør
`isPodium(o)` og gjetter aldri ut fra om `sections` finnes. Typen lagres i fila fra filformat 12 (migreringen
`persistence/migrations/v11.ts` setter den på eldre skisser), og `variantError` i `persistence/guards.ts` avviser en ting
med ukjent type eller et podium uten seksjoner.

Om det er en disk eller et podium lagres ikke: det leses av formen (K13, `funcByShape`), så det aldri kan bli stående
feil når seksjonene endres.

Flex og tekstil oppfører seg likt og skiller seg bare i spennene mellom knutepunktene (Bjørn 12.12.2026). Derfor bruker de
de samme typene for endene sine (`domain/ends.ts`): `End` (`'from'` eller `'to'`), `PerEnd<T>` (én verdi per ende) og
`Segment` (et løp fra → til). Trykket på en tekstil har én type, `PrintSize` i `calc/textile/common.ts`, enten det er en
ramme på vegg, en side av en frittstående ramme eller dørblad og overstykke.

Id-ene har en type per slags ting (`domain/ids.ts`): `WallId`, `TextileId` og `ObjectId`. De er fortsatt strenger i fila
og i alle nøkler, så en vanlig streng godtas, men en vegg-id godtas ikke der det skal være en tekstil-id. Funksjonene som
endrer én ting ut fra id-en (`stretchWall`, `removeTextile`, `moveObject` og de andre i domain), spør etter riktig slag.
`src/domain/ids.test.ts` viser det med typetester. Valgnøklene i planen (`PlanSelection`) er uendret.

## 4. Feil har en kode, teksten står ett sted

En regel som sier nei, gir en feilkode (`Feil` i `domain/result.ts`), ikke en tekst: `{ error: { kode: 'disk-ikke-plass' } }`,
eller med tallene teksten trenger, `{ kode: 'tekstil-for-kort', min: 0.5 }`. `Result<T>` er enten det som ble bedt om,
eller `{ error: Feil }`. Funksjonene som bare sier hvorfor noe ikke går (`doorBlocked`, `shelfFits`, `foilBlocked` …), gir
`Feil | null`.

Teksten brukeren leser, lages i `ui/feilTekster.ts` (`feilTekst`, og `withText` for et helt resultat). Typen krever en tekst
for hver kode, og `ui/feilTekster.test.ts` sjekker at alle kan sies. Test en regel på koden; test teksten bare der ordlyden
er poenget. Sammenlign aldri to feil med `===`: sammenlign `kode`.

Ikke flyttet ennå: tekstene på plater som ikke tar print (`noPrint`, `noDecal` i `domain/plates.ts`) og tekstene ui-en
lager selv. Calc og persistence (fotplater som treffer, filer og lagret tekst som ikke kan åpnes) bruker de samme kodene.
Ikke flyttet: merknader som ikke er avvisninger, som `beamNote`.

## 5. Kalkylen regner med et grunnlag

Alt kalkylen regner med, kommer inn som én verdi, et grunnlag (`Grunnlag` i `calc/grunnlag.ts`): byggereglene, katalogen,
kostgrunnlaget, prisartiklene regnet fra det, og en kode som sier hvilket grunnlag det er. `calc(v, grunnlag, standvegger)`
og `calcContext` leser ingenting globalt. Det gjør at et tilbud kan regnes med reglene og prisene det ble laget med, og at
en kunde eller en dato kan få sitt eget grunnlag når OMS kobles på. Beslutningen står i
[beslutninger/regler-og-priser-som-data.md](beslutninger/regler-og-priser-som-data.md).

Et grunnlag endres aldri på stedet. En endring (katalog, kostgrunnlag, forutsetningene for tekstilrammen) lager et nytt
med `withRules`, `withCatalog` eller `withCostBasis`, og det nye får en ny kode, så noe som er lagret per grunnlag (en
cache) aldri gir et gammelt svar. `STANDARD` er reglene, katalogen og eksempelkostgrunnlaget slik appen leveres, og det
testene regner med.

Ingen fil i `calc/`, `domain/` eller `cost/` importerer `RULES`; `calc/grunnlag.test.ts` feiler om en gjør det. Funksjonene
som trenger en regel, får den som argument (tegneverktøyene i `domain/` får reglene fra ui-en). Prisartiklene er
grunnlagets: `itemDefs(regler)` gir dem, og `pricingFrom(kostgrunnlag, regler)` priser dem, så andre hyllehøyder gir egne
hylleskinner. `withRules` priser artiklene på nytt. Bare standarden leser `RULES`: `STANDARD` i `calc/grunnlag.ts` og
`DEFAULT_PRICING` i `pricing/data.ts`.

**Systemmål er ikke regler.** Målene skissen er tegnet og lagret i, står i `rules/measures.ts` (`MEASURES`): modulspennet
for vegg og gjerde, stolpens bredde og høyde, føttene, 94-lengdene for hevet og lav vegg, gjerdets stolpe, rammens dybde,
gulvrutenettet og kappet i hver ende av en teppelengde. De er det Foga-delene er, og en vegg uten egen høyde, eller en
modul, betyr det samme i hver skisse. Derfor leser `domain/` dem direkte (`standardTop()`, `wallTop(w)`, `spanOf(w)`, `CELL`),
og reglene har de samme verdiene, hentet derfra. Et grunnlag med andre systemmål avvises (`hasMeasures`): da ville kalkylen
bygge en annen stand enn den som er tegnet. Skal et systemmål endres, endres det i `measures.ts`, og alle lagrede skisser
med det.

**Foga-oppskriftene er systemet, som systemmålene.** `RECIPES` (`foga/recipes.ts`) sier hvilke deler hver ting bygges av:
profiler, koblinger, føtter, standardlengder. Det er Foga-sortimentet, ikke et valg per kunde eller dato, og disk, dør og
ramme tegnes av de samme oppskriftene i planen. Derfor er de ikke en del av det et grunnlag velger, men de er med i
grunnlagets kode (`SYSTEM_CODE`, fingeravtrykket av oppskriftene og systemmålene): et resultat regnet av en app med andre oppskrifter
har en annen kode. Disken bygges én gang per form og holdes svakt per seksjonsliste (`counterBuildOf` i
`domain/counterShape.ts`), med bare de siste 64 formene etter innhold, så hurtigminnet aldri vokser forbi diskene som finnes.

**I appen** holder `ui/grunnlag.ts` grunnlaget som én lager: `current()` gir tilstanden nå (grunnlaget, delene hans, katalogoppslaget
`idx` og plasseringsreglene `place` regnet fra det, produktendringene og kostgrunnlagets historikk), `subscribe` varsler ved
bytte, og `useGrunnlag()` lar en komponent tegne på nytt. Katalogendringer, kostgrunnlag og forutsetningene for
tekstilrammen lager hver et nytt grunnlag; ingenting endres på stedet. Kalkylen i appen (`ui/calcCache.ts`) holdes per
grunnlag, standvegg-vilkår og variant i `WeakMap`-er, så et nytt grunnlag aldri får et gammelt svar. Fila husker koden til
grunnlaget tilbudet sist ble lagret med (`Project.grunnlag`), og når den åpnes med andre regler eller en annen produktliste
(samme kostgrunnlag), sier appen fra.

En komponent leser grunnlaget med `useGrunnlag()` og har det med i avhengighetene til `useMemo` og `useCallback`, så den
regner på nytt ved bytte. Kode som kjører på en hendelse eller i en beregning (pekere, redigeringer, oppslag som
`productOf` og `artnrName`), leser `current()` når den kjører. `ui/env.ts`, som holdt reglene, katalogen og prisene som
navn andre filer leste og som endret seg, er borte; `src/test/imports.test.ts` feiler om fila kommer tilbake eller en fil
eksporterer en `let`.

## 6. Skissen har én lager, sidene leser den selv

Skissen (prosjektet, variantene, angre og gjør om) ligger i én lager, `createSketchStore` i `state/sketchStore.ts`:
`getState`, `dispatch` og `subscribe` rundt `reduce` i `state/history.ts`, og den varsler bare når tilstanden faktisk
endres. `App.tsx` lager den én gang og gir den videre i `SketchContext` (`ui/sketch.ts`). Sidene og båndene leser det de
trenger selv: `useSketch()` gir tilstanden, `useSketchDispatch()` gir `dispatch`, og `useCalc()` gir kalkylen for valgt
variant med grunnlaget og standvegg-vilkårene. Tilbudet, arbeidsordren, skissebåndet og toppmenyen tar derfor nesten
ingen props, og en ny side trenger ikke at `App.tsx` fører data ned til den.

Hvilken side som vises, ligger i `ui/nav.ts` (`useNav()`, `setPage`, og `showInBasis(sti)` som åpner Kostgrunnlag på
radene en sti peker på). Den erstatter vindushendelsen som «Slik er det regnet» brukte før.

Plan, 3D og skuffene redigerer gjennom ett objekt, `EditFns` i `ui/editor/editFns.ts` (`onEdit`, `onCheckpoint`, `onDragEnd`),
i stedet for tre løse props. En visning uten objektet (forhåndsvisningen) er skrivebeskyttet.

`react/exhaustive-deps` er en feil i `.oxlintrc.json`, så en `useMemo` eller `useCallback` som glemmer en avhengighet
stopper bygget.
