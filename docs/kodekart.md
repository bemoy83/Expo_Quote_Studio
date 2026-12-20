# Kodekart: hvor koden for hvert produkt ligger

Startpunkt for en endring på ett produkt. Oppdateres i hvert trinn av ryddeplanen (november 2026), slik at kartet alltid
stemmer med koden. Begreper: [vegger.md](vegger.md), byggereglene nummerert: [byggeregler.md](byggeregler.md) (koden viser til nummeret, `src/test/byggeregler.test.ts` holder dem i takt), Foga-bakgrunn: [foga-system.md](foga-system.md), priser:
[prismodell.md](prismodell.md), kost: [kostmodell.md](kostmodell.md), tegnspråket i plan, veggriss og tilbud: [arbeidstegning.md](arbeidstegning.md), forhåndsvisning mens man tegner: [forhandsvisning.md](forhandsvisning.md), pille og skuff for valgt objekt: [pille-og-skuff.md](pille-og-skuff.md), det som ikke er bygget ennå: [ikke-bygget.md](ikke-bygget.md).

## Lagene

Alt avledes fra modellen (`Variant` i `src/domain/types.ts`). Tabellen står i lagrekkefølgen, laveste først: et lag
importerer bare fra lag under seg ([arkitektur.md](arkitektur.md), testet i `src/test/imports.test.ts`). Skjermen står øverst.

| Lag | Mappe | Hva |
| --- | --- | --- |
| Stykkliste | `src/foga/` | Foga-systemet: strukturen, oppskriftene og delene som stykklisten (`calc/bom/`) teller. Profilbiblioteket (Bjørn 8.12.2026): `foga/profiles.ts` har omrisset av hver målt profil, kanalene og tekstilsporene lest av det (`channelsOf`, én Flex-kanal for Flex og Fabric), skinnehøyde og -dybde (`railHeight`, `railDepth`) og hvor langt en plate går inn i kanalen (`plateInto`); vegg, disk, overstykke og 3D leser det, test `foga/profiles.test.ts`. Ny målt profil: omrisset der og én linje i testens tabell. Koblingsbiblioteket (steg 2): `foga/couplings.ts` sier hvor hver kobling sitter og hva den låser i (`COUPLINGS`: kanal, ende, midtrør, gjennom, gulv), og hvor mange endekoblinger en profilende tar (`endSeats`: én, to i 292); oppskriftene sier bare hvilken kobling, og stykklisten teller antallet derfra. Testen `foga/couplings.test.ts` sjekker at hver kobling oppskriftene bruker finnes, og at en kobling som låser i kanal møter en profil med kanal. Skinnene i stykklisten og kalkylen (standard, lav og hevet vegg) telles fra seksjonen `wallSection` for hver modul, ikke per veggtype, og koblingstallet i kostnadsoppskriftene (`cost/itemDefs.ts`) fra `endSeats`. Noden (steg 3c): `foga/nodes.ts` velger profilen i et knutepunkt med `nodeFor(retninger, produktets valg)`, den første med Flex-kanal mot hver retning, og hvor mange kvart omdreininger den står; disken har valgene `RECIPES.counter.nodes` (92L, 93, 94), veggen bare `RECIPES.wall.post` (94). Et spenn mellom to noder er `spanBetween(cc, a, b)` (c/c minus halve noden i hver ende, 94: 20); skinnelengdene i stykkliste og kalkyle leser den. Overstykket over dør og forheng er en seksjon `openingSection` i `foga/section.ts` (skinner og plate), lest av stykklisten og platen. Spennet (steg 5): veggproduktets største, minste og steg står i `rules.wall.span` (`moduleSpans` legger modulene etter produktets spenn, `spanOf` i `domain/wallProducts.ts`; kostradene for alle modullengder, gjerdets med, telles fra `allSpans`); platebredden er `plateWidth(cc)` i `foga/section.ts` (lysåpning + 16), og stykklisten merker en plate utenfor sortimentet (`inRange` i `domain/plateRange.ts`) «utenfor sortimentet». Disken (steg 7): `layoutBuild` i `foga/counter.ts` tar stolpen i hver node fra `nodeFor`, boksen og skinnelengdene fra `nodeReach` (nodepunktet `nodePoint`: der Flex-kanalenes senterlinjer krysser) og platens inntrekk fra `plateInto`; `COUNTER_FACE` og `COUNTER_JOINT` (10 og 20, lest av hjørnenoden) er det plan, skuff, 3D, dekor og tekstil på disk leser i stedet for egne tall, og 3D dreier stolpene med `NodeFit.turns` (`turned`). Kalkylelinjene (steg 6): én bygger `sectionUses(seksjon, cc, n)` i `calc/context.ts` gir skinnene, platen i hvert felt for standard, lav og hevet vegg, gjerde og overstykket (`openingUses`). Prisartiklenes id er delen og målet: `ITEM.post(lengde)` (`stolpe-94-2490`), `ITEM.plate(b, h)` (`veggplate-976x2440`, samme id dreid; én per størrelse i sortimentet `PLATE_RANGE` i `domain/plateRange.ts`, lest av produktene: veggens modulbredder og felt, overstykket, disken i hver høyde og hvert hyllesett med skyvedører; `plateUses` i `calc/plates.ts` gir artikkelen, utenfor sortimentet per m² med tillegg, likt for vegg og disk), `ITEM.rail(profil, lengde)`; et kostgrunnlag med gamle id-er avvises ved innlesing. Systemet (steg 7b): hvilke profiler veggen, takdrageren og tekstilrammen er bygget av står ett sted, `SYSTEM` i `foga/system.ts` (94, 92, 91, 292, 43TX, 92LTX); oppskriftene og målene i `rules/rules.ts` (stolpe, skinner, lysåpning, plate, takdrager, rammedybde, `inFrame.side`) leses av profilbiblioteket og nodene, aldri skrevet inn (test `rules/rules.test.ts`). En målt profil har bare ett mål, omrisset (`profileSize`, `railHeight`, `railDepth`); delelisten `foga/parts.ts` har tverrsnitt bare for profiler som ikke er målt ennå. Tekstilens hjørnestolpe og karm leser `nodeReach` (92LTX 37, 43TX 20), og 3D tegner 92LTX-hjørnet ved `nodePoint`. Lesere uten egne mål: kalkylen bygger snittet til hver modul én gang (`Built.sections`, `moduleSection` i `calc/built.ts`: veggen, overstykket over dør og forheng, og om åpningen er forheng; et produkt katalogen ikke kjenner er dør), og 3D-veggen (`editor/scene3d/build/walls.ts`, `doors.ts`) og veggrisset (platene `ModulePlates`/`Plate`, påbygget `raiseDrawing`/`Raise` i `editor/plan/elevation.tsx`, valgt felt og malingsflatene i `WallElevation.tsx`, arbeidsordrens `ShelfElevation.tsx`) tegner skinner og plater derfra: høydene fra seksjonen, på tvers lysåpningen `ModuleSection.light` og platebredden `ModuleSection.plateWidth`, og `feltRect` legger et felt ut langs veggen, dørens vinduer (`doorWindows`, `doorLevels`) leser overstykkets seksjon, og hylleknekt, dørramme og rammebredde i 3D og veggriss leser profilbiblioteket (`profileSize`, `flangeTop`, `railDepth`) |
| Regler | `src/rules/rules.ts`, `src/rules/measures.ts`, `src/foga/recipes.ts` | Byggereglene (`RULES`), systemmålene skissen er tegnet i (`MEASURES`: modulspenn, stolpe, høyder, rammedybde, gulvrutenett; `standardTop`, `wallTop`, `raiseLen`, `isLow` leser dem), oppskrifter og støtteregler |
| Modell og redigering | `src/domain/` | Datatypene og rene funksjoner som endrer en variant. Id-er: `ids.ts`. Plangeometri som alle deler (millimeteravrunding `r3`, retning `dirOf`, punkt ut langs en linje `pointOut`, midtpunkt `midOf`, samme punkt `samePoint`, avstand til et stykke `distToSegment`, står på standen `onStand`): `geom.ts`, aldri en lokal kopi |
| Kost | `src/cost/` | Kostmotoren ([kostmodell.md](kostmodell.md)): leverandørens prisliste (`prices.ts`; eksempelpriser i `example-list.ts`, den ekte Foga-listen publiseres ikke), tallene (`params.ts`) og de seks reglene for kost og pris fra DG (`model.ts`, med tester). Kostgrunnlaget som fil med versjon (`basis.ts`, med tester), lagret i nettleseren (`persistence/storage.ts`), aktivt i lageret `ui/grunnlag.ts` (`current().costBasis`), lastet inn fra kortet (`ui/pages/costbasis/CostBasisCard.tsx`) på siden Kostgrunnlag (`ui/pages/costbasis/CostBasisPage.tsx`, fanene i `Explain.tsx`, `References.tsx` og `History.tsx`): hvert tall som felt med sti, eier, status, kilde, dato og anbefaling (`fields.ts`: `basisFields`, `withValues`, `placeholders`, med tester), regneark ut og inn for økonomi (`sheet.ts`: `toSheet`, `readSheet`, med tester), og et lagret grunnlag som ikke kan leses tatt vare på (`loadCostBasis`, `loadHistory` i `persistence/storage.ts`, med tester), byggereglene og formlene ved siden av (`ui/pages/costbasis/rows.ts`). En sti i «Slik er det regnet» åpner siden på radene den peker på (`showInBasis` i `ui/nav.ts`). Redigering i ark og versjoner (`ui/pages/costbasis/Edit.tsx`, `cost/history.ts`, historikken i `ui/grunnlag.ts`), referansestandene før og etter en endring (`calc/referenceSet.ts`). Tid per håndteringstrinn (`time.ts`: `Time`, `HANDLING_STEPS`, `addTime`), prisartikkelen som type (`PriceItem` i `items.ts`). Prisartiklene (`cost/itemDefs.ts`: `itemDefs(regler)` gir artiklene for grunnlagets regler, systemmålene (spenn, hevelengder, stolper) for alle og en hylleskinne for hver standardlengde reglenes hyllehøyder gir; `isItemId` sier hva et kostgrunnlag kan ha oppskrift på, en hylleskinne i hvilken som helst lengde også; en skinne grunnlaget mangler, får eksempeloppskriften for lengden, `lengthRecipe`, gjennom `forItems` i `basis.ts`, både i `pricingFrom(kostgrunnlag, regler)` og på Kostgrunnlag-siden; og eksempeltallene `EXAMPLE_TIMES`, `EXAMPLE_RECIPES`, `EXAMPLE_CATALOG` som kostgrunnlaget fyller inn) får kost og pris fra motoren i `items.ts`, katalogprodukter uten oppskrift kost og tid fra `catalogOwn` i `pricing/data.ts`; grunnlaget i `ui/grunnlag.ts` gir kalkylen `pricing` fra aktivt kostgrunnlag. Kalkylepanelet `ui/editor/calc/CalcPanel.tsx` (kondensert for selger, [prismodell.md](prismodell.md) §5; rabattfeltet i `DiscountField.tsx`, DG under summen og «Internt» i `Margin.tsx`, tallformene i `figures.ts`): hva hver bruker ser (selger, senere kunde), sorteringen (gruppe, navn, pris), filtrene (plassholderpris, uten kost) og sammenligningen med en annen variant i `ui/editor/calc/view.ts` (`VIEWS`, `AUDIENCE`, `arrange`, `compare` med `compareKey`, og `quoteRows`: linjer som er én tilbudslinje som én rad med delene under, fra `calc/quoteLines.ts`; med tester); planen og kalkylen peker på hverandre gjennom posisjonsnumrene i `ui/editor/calc/link.ts` (`chosenLines`: det valgte i planen åpner gruppen og markerer linjene; `marksOf`: linjen man holder over eller har åpnet markerer bare det den priser, tegnet av `editor/plan/layers/MarkLayer.tsx` med skyggen fra `editor/plan/layers/shade.tsx`, som `PickLayer` også bruker; med tester); rabatten på standen i `pricing/discount.ts` (`discountKr`, med tester), lagret som `Variant.discount`, trukket fra i `calc/summary.ts` (`gross`, `discount`, `sum`) og vist på tilbudet; indirekte kost og resten under «Internt»; DG-mål for gruppe og stand utledet fra prisartiklenes mål i `pricing/target.ts` (`targetPrice`, `dgTarget`, med tester); trykk på en kalkylelinje åpner «Slik er det regnet» (`ui/editor/calc/Trace.tsx`, fra `PriceItem.trace` og `CalcLine.uses`) |
| Pris | `src/pricing/` | Prismodellen: hvordan en linje prises (`model.ts`: `priceLine`, `sumItems`) og prisene kalkylen bruker, regnet fra aktivt kostgrunnlag (`data.ts`: `pricingFrom`). Her skal en prisliste fra OMS leses inn. Henter fra `cost/`, aldri omvendt |
| Kalkyle | `src/calc/` | Foga-stykklisten for standen: `bom/fromVariant.ts` (standskissen som Foga-struktur) og `bom/engine.ts` (`bom`: delelisten). Grunnlaget kalkylen regner med (`grunnlag.ts`: `Grunnlag` med regler, katalog, kostgrunnlag, prisartikler og kode; `STANDARD`, `withRules`, `withCatalog`, `withCostBasis`; [arkitektur.md](arkitektur.md) §5). `calc.ts` kjører linjeblokkene per produkt (`lines/*`, `textile/lines.ts`) på felles kontekst (`context.ts`); `summary.ts` gir grupper, margin, nøkkeltall og BOM. Typene i `types.ts`. Posisjonsnummer (ett per artikkel, samme på tilbud og tegning): `positions.ts`, med tester |
| Lagring | `src/persistence/file.ts`, `migrations/`, `storage.ts` | Filformat og versjon; eldre versjoner fra `MIN_VERSION` (9) leses gjennom migreringskjeden, ett steg per versjon. All lagring i nettleseren går gjennom `storage.ts`: tekst som ikke kan leses, tas vare på under `<nøkkel>.reserve` (`readKept`, `keepAside`) og vises i banneret `ui/shell/StorageNotice.tsx` til den er lastet ned eller forkastet. Feilsiden `ui/ErrorBoundary.tsx` tilbyr skissen som fil og «Start med tom skisse», som setter den lagrede til side først (`startOver`). Det som leses inn, sjekkes før appen bruker det: elementene i hver variant og egne motiver i `persistence/guards.ts` (`variantError`; et motiv må være png eller jpeg, ellers utelates det, og en lagret skisse som mister et motiv, tas vare på hel først, og `motifBackground` lager bare CSS-`url()` av trygge kilder), produktendringene i `readEdits` (`catalog/edits.ts`), rammemålene i `ownInFrame` (`rules/rules.ts`). Den bygde appen har en Content Security Policy (bare egne skript; `vite.config.ts`), og temaet før første tegning ligger i `public/theme.js` |
| Plan | `src/ui/editor/plan/PlanView.tsx`, `layers/`, `pointer/` | `PlanView.tsx` setter sammen lagene og markøren. Hvert produkt tegnes i sitt lag i `layers/`. Klikk og dra: `pointer/usePlanPointer.ts` velger dra-type ved trykk (pennen i hånden, eller for Velg det som ligger under pekeren, `pointer/select.ts`), og hver dra-type har sin fil i `pointer/` (`stroke`, `plates`, `floor`, `roll`, `carpetFill`, `object`, `wall`, `beam`, `room`, `textile`, `freeMove`, `click`), når et trykk blir et drag avgjør `pointer/moved.ts` (`goneFrom`, hver type sier hvor langt), Shift, Alt og «Fin» settes i `pressKeys`/`moveKeys` i `usePlanPointer.ts`, og et drag av innervegg eller takdrager lages av `wallDrag` i `ui/editor/drag.ts` (plan og 3D), pluss `place` for dør, dekal og møbel: trykk viser fantomet, slipp over samme mål lagrer (klikket i `opening`, `decor`, `object`), dra bort eller Esc avbryter. Klikkreglene i Velg ([pille-og-skuff.md](pille-og-skuff.md)) ligger i `pointer/click.ts`: et klikk velger uten skuff, et nytt klikk på det samme beholder valget, og tomt gulv eller Esc slipper det. Planen har ikke dobbeltklikk, og skuffen åpnes med Mer i pillen. Et drag slipper aldri valget. Hva et valg gjelder, leses ett sted: `chosen(v, sel)` i `selection.ts` gir en union per type (vegg, dør, tekstil, dekal, hylle, rom, takdrager, møbel, frittstående, engangsteppe) med det valgte slått opp, og nøkkelen, Delete, pillen, hvor den står og skuffene bygger på den (med tester). Hva planen gjør med hver type valg (motor 3, Bjørn 7.12.2026) står i én tabell, `SELECTED` i `selected.ts`: hvor pillen står (`anchor`), hva den holder (`pill`) og hva Delete fjerner (`remove`, også `deleteSelection`); ny type valg er én oppføring der. Pillen over det som er valgt: `pill/SelectionPill.tsx`, med innholdet per type bygget i `pill/floor.tsx` (engangsteppe), `pill/objects.tsx` (rom, takdrager, møbel, frittstående), `pill/door.tsx`, `pill/wall.tsx` (vegg, tekstil, dekal) og `pill/shelf.tsx`, felles deler i `pill/parts.tsx`; Detaljer åpner skuffen. Hurtigvalget over verktøylinjen: `quick/QuickPicks.tsx` velger fil per verktøy (`quick/wall.tsx`, `floor.tsx`, `profile.tsx`, `fitting.tsx`, `podium.tsx`, `objects.tsx`), alle bygget av de samme delene i `quick/parts.tsx` (`QName`, `QBtn` med `setting` og `disabled`, `Sw`, `Palette`, `Sep`, `More`), som valgpillen også bruker; prinsippet Navn · Hva · Utseende · Mål · «…» i [pille-og-skuff.md](pille-og-skuff.md). Hvor den står: byggesteinene i `pill/pillAnchor.ts` (borte fra standens midtpunkt for vegger, forbi totalmålene og sidenavnet ved standkanten, ellers under; holder seg unna standbrikken, minikartet og docken; med tester). `PlanView.tsx` viser den med en gang, og skjuler den mens man drar, med skuffen åpen og med en penn i hånden. Rotering av møbel og frittstående tekstil (pillen og R): `editor/plan/turn.ts` med `rotateObject` (`domain/objects.ts`) og `rotateFreeTextile` (`domain/textile/free.ts`); bytt variant: `setObjectProduct`, og hvilke varianter som tilbys i `ui/editor/objectFamily.ts` (samme produkt, eller samme gruppe og fotavtrykk). Tester i `domain/objectTurn.test.ts` og `domain/textile/free.test.ts`. En dør holder så lenge pekeren er der bladet kan slå (`inSwingArea` i `domain/doorPose.ts`, lest i `pointer/place.ts`), og slagside og hengsel følger pekeren (`doorAim`/`placeOpening` i `domain/doors.ts`, med tester). Tøm har ingen pensel: `pointer/erase.ts` finner det øverste under pekeren (grafikk før vegg, dør før vegg, møbel før gulv, hele rommet) og visker det; hvert lag demper og skraverer det som skal bort (`layers/erasing.ts`, `ErasingProvider.tsx`, samme skravur som ugyldig: `HatchPattern`); vegg og takdrager går som strek via `stroke`. Treff under pekeren i `pointer/hits.ts` (med `onWallBand`: midten av en vegg velger veggen, utenfor velges tekstilen på den siden). Det et klikk i Velg ville valgt, får en svak skygge i `layers/PickLayer.tsx` (fra `picked` i `usePlanPointer.ts`), og pillen bytter mellom vegg og tekstil (`layerSwitch` i `pill/wall.tsx`). Felles farger og strektykkelser ligger i `planStyle.ts`. Forhåndsvisningen mens man tegner ([forhandsvisning.md](forhandsvisning.md)) er en dempet visning av resultatet, allerede ved peking: `next.ts` finner målet under pekeren og redigeringen et klikk eller slipp der gjør (samme domenekall som `pointer/`), App gir det den ville lagret (`ui/editor/edits.ts`, delt med `onEdit`) og kalkylen, og hvert lag gir det det tegner som deler med nøkkel (`wallParts`, `textileParts`, `shelfParts`, `beamParts`, `objectParts`, `roomParts`; typene og sammenligningen i `layers/parts.ts`). `layers/Twin.tsx` tegner skissens deler, og bare delene neste variant tegner annerledes med `PHANTOM`-styrke i stedet for skissens (tester i `nextArea.test.ts`). Gulvet sammenlignes rute for rute (`nextArea.ts`, klipp og maske i `layers/NextDefs.tsx`). Følger (en frittstående tekstilvegg som er lagret som før, men bygges annerledes) finnes i `nextFollow.ts`: delene den eier tegnes som de blir med full styrke, ring der de endres og tekst i hintlinjen. Neste variant og kalkylen regnes ut i `nextState.ts`, bare når målet endrer seg. `layers/PreviewLayer.tsx` legger til målpillen (`MeasurePill`, hvor den står i `pill/pillPlace.ts`), skravuren der det ikke går (`InvalidSeg`/`InvalidShape`), grunnen i hintlinjen via `onHint`, Tøms strek, romhåndtakene og valgte engangsteppebaner; byggesteinene i `layers/Previews.tsx`, gulvets mål i `layers/measures.tsx`, verdiene i `planStyle.ts`. `planScale.ts` gir lagene skalaen på skjermen (`u`, meter per skjermpiksel, `lw` 1,5 på dokumentene og detaljnivå `full`/`compact` under 55 px/m), så strekbredder kan oppgis i skjermpiksler (`linePx`) og tekstbredder anslås (`textPx`). Størrelsen på skjermen måles med `ui/useElementSize.ts`, også for veggrisset og 3D-bildet på tilbudet. Målkjedene: hva som måles i `dims.ts` (totaler, plasseringsrad, modulkjede for valgt vegg, med tester), lagt ut av `layers/DimLayer.tsx`; selve kjeden tegnes av `DimChain.tsx`, som veggrisset også bruker. Regel: alle mål på tegningen tegnes med `Chain`, målpillen er bare for live-tall mens man tegner eller drar ([arbeidstegning.md](arbeidstegning.md), «Mål»). Tegnforklaring og tegningshode i gangfeltet foran: `layers/Legend.tsx`. Posisjonsnummer (bare i miniplanen på Tilbud og Arbeidsordre, aldri på tegneflaten): `layers/PosLayer.tsx`, numrene fra `calc/positions.ts`, valget i `selection.ts`, og miniplanen for Tilbud og Arbeidsordre i `PlanPreview.tsx` |
| 3D | `src/ui/editor/scene3d/build.ts`, `build/`, `Scene3D.tsx`, `pointer/` | `build.ts` kjører én del per produkt i `build/` på felles kontekst; hvordan en valgt eller kolliderende del ser ut, står ett sted (`look.ts`: `applyLook`, `chosenLook`, med tester). Minikartet i planen lastes etter første tegning (`ui/afterFirstPaint.ts`), og three.js og stand-logikken er egne biter i bygget (`vite.config.ts`). Konteksten (`build/context.ts`: materialer per lag, farger, `along`). Standen bygges én gang (Bjørn 28.11.2026): 3D leser det kalkylen har bygget og regner aldri en regel ut på nytt; det som er plassert ligger i `CalcResult.built` (`calc/built.ts`: modulene, hevede stolper, toppen på hver vegg, tekstilramme og rom, det høyeste som er bygget, takdragerne som de 292-stykkene de bygges av med den stående 92 i halvmeterskjøten (T18), 94-stykkene som løfter dem, og hyllene som bygges med brakettene plassert fra `placedBrackets` i `domain/shelves/brackets.ts`, den samme som teller dem), sammen med stolper, dragere, kroker, løft, vaiere, støtteplater, tekstilrammene (`production`) og innsatser. Grepene i 3D (`grips.ts`), romtaket og tilbudsbildet står på høyden derfra; motivteksturer i `build/motifs.ts`. Foga-profilene (omrisset fra profilbiblioteket `src/foga/profiles.ts`) og annen geometri som er lik hver gang (justeringsfot, stolpefeste 795, 92LTX-hjørner per retning) lages én gang i `build/profiles.ts` (`shared`, `unitProfile`) og skaleres til lengden; `dispose` i `build.ts` lar den ligge. Det de tre 3D-bildene deler (renderer, størrelse, bytte av scene der den nye tegnes før den gamle kastes, så shadere og teksturer beholdes): `view.ts`. 3D-visningen `Scene3D.tsx` setter sammen kamera og peker: hva som ligger under pekeren og hvor på gulv eller veggflate i `pointer/hits.ts`, hva et trykk drar og hva et klikk velger i `pointer/drag.ts` (et drag er aldri et klikk: slipp etter drag eller rotering endrer ikke valget; et klikk følger klikkreglene i `editor/plan/pointer/click.ts`), pillen over det valgte i `pill.ts` (skjult mens man drar eller snur kameraet), slipp fra Profilering i `drop.ts`, og det som tegnes over scenen (slippflate, demping ved hover i kalkylen; et rom endrer størrelse bare med grepene sine, R5) i `overlays.ts`. Miniatyren i planen: `Scene3DPreview.tsx`. Bildet øverst på tilbudet: `QuoteRender.tsx` (tegnet én gang til `<img>` så det skrives ut, numre på tekstilveggene). Lyset (himmel og sol med skygge) er felles for alle tre i `lights.ts` |
| Skjermen | `src/ui/App.tsx` | Setter sammen sidene og Standskisse. Mappene: `ui/editor/` er Standskisse (planen, 3D, panelet, kalkylepanelet, produktene og tegneverktøyene: penner, redigering, dra og snarveier), `ui/pages/` er sidene (tilbud, arbeidsordre, kostgrunnlag, katalog), `ui/shell/` toppen og båndene, og rett i `ui/` ligger det begge bruker (farger, format, grunnlag, motiver, navn, kontroller). Skissen ligger i lageret `state/sketchStore.ts` (`createSketchStore`), gitt videre i `SketchContext` (`ui/sketch.ts`: `useSketch`, `useSketchDispatch`, `useCalc`); siden som vises i `ui/nav.ts`; plan, 3D og skuffer redigerer gjennom `EditFns` (`ui/editor/editFns.ts`); [arkitektur.md](arkitektur.md) §6. Kaster tegningen en feil, viser `ui/ErrorBoundary.tsx` en feilside med «Last ned skissen» og «Last inn på nytt» i stedet for hvit skjerm (`AppError` rundt `App` i `main.tsx`); 3D og minikartet har hver sin grense, så planen virker selv om 3D ikke kan lastes etter en ny utrulling (`ViewError`). Verktøy, penn og penninnstillinger: `editor/useTools.ts`. Tastatur: `editor/useShortcuts.ts`, og hva Delete fjerner i `deleteSelection` (`editor/plan/selected.ts`, med test). Båndet med varianter og nøkkeltall: `shell/SketchBand.tsx`. Nøkkeltallene (`shell/KeyFigures.tsx`) viser detaljlinjene bare når hele raden får plass på én linje (målt med en usynlig kopi); ellers vises kort rad, og et trykk åpner et kort med alle detaljer. Skuffene for det som er valgt: `editor/plan/Drawers.tsx`. Skuffen har egen tilstand (`drawer` i `App.tsx`, `DrawerState` i `editor/plan/selection.ts`): et vanlig valg åpner den ikke, Mer i pillen og et valg fra panelet åpner den i detalj, og den lukkes når valget ikke har skuff (`hasDrawer`). 3D gjør det samme: et klikk viser pillen (`editor/scene3d/pill.ts` plasserer den), Detaljer åpner skuffen. Skuffen står i `.drawer-frame` med to høyder: kompakt (270 px) og detalj (omtrent 60 % av tegneflaten, minst 420 px). Kanten øverst (`editor/plan/DrawerHandle.tsx`) bytter ved klikk eller drag, og Mer åpner alltid i detalj. Skuffen har to deler: innstillinger (med grafikkhylla eller dørens miniplan under, bare i detalj) og veggrisset, som fyller det som er igjen (`wd-fit`). Planen over blir kartet. Kalkylen per variant, bufret: `calcCache.ts`. Navnepillen over ikonknappene (i stedet for nettleserens title-boble): `NameTip.tsx`, én forekomst i App som leser `title` i formen «Navn · forklaring (tast)»; oppdeling og plassering i `tip.ts` (med test) |
| Skuffer og panel | `src/ui/editor/plan/*Drawer.tsx`, `src/ui/editor/panel/Rail.tsx` | Innstillinger per produkt. Veggskuffen: `WallDrawer.tsx` setter sammen det `wallDrawer/focus.ts` sier skal vises, delene ligger i `editor/plan/wallDrawer/` (se Vegger). Innstillingene i skuffene og standbrikken (`editor/panel/StandSettings.tsx`) er bygd av `Section` i `controls.tsx`: tittel i dempede versaler med verdien når innholdet ikke viser den («HELE VEGGEN · HVIT 9010»), ikonknapper til høyre, innholdet rett på flaten; valg med `FlatChoice`, valgt fyll `--chosen` (verktøy man tegner med beholder ink); en side som kan speiles (dørens slag, hjørnestandens åpne side) er verdien i tittelen og én ikonknapp. Duk og motiv: `FabricSection`, trykkfilene: `Shelf` (begge i `editor/plan/drawerParts.tsx`). Panelet: `Rail.tsx` har stripen og fanevalget, hver fane ligger i `editor/panel/sections/` (`WallSection`, `FloorSection`, `ProfileSection`, `EquipSection` med søk) |
| Sider | `src/ui/pages/quote`, `workorder` | Tilbud (med trykkfilene kunden leverer og CSV-eksport av trykklisten i `pages/quote/printCsv.ts`, filene fra `printFiles` i `calc/textile/production.ts`) og Arbeidsordre (plukkradene i `pages/workorder/pickRows.ts`). Antakelsene for tekstilrammen redigeres på Kostgrunnlag › Regler (`pages/costbasis/InFrame.tsx`). Produksjon og Plukkliste er fjernet (Bjørn 8.11.2026) |

**Ny eller endret linje i kalkylen:** finn produktets blokk i `calc/lines/` (eller `calc/textile/lines.ts`). Det som
er bygget (moduler, stolper, takdragere, fotplater, produksjon) og hvem som betaler, ligger i `calc/context.ts`.
Rekkefølgen på linjene i tilbudet er rekkefølgen blokkene kjøres i `calc/calc.ts`.
Hva en tekstilside har i rammen (trykt, hvit, kundens, ingen, X20) leses alltid gjennom `hasFabric` og `madeFabric` i
`domain/textile/fill.ts`.
Felles dør-kloss (Bjørn 6.12.2026): `domain/doorPose.ts` er hvordan en dør ligger i planen (`DoorPose`: åpning a–b, hengselkarm, slagside, bladbredde), sikte ved trykk og dra (`aimAt`, `DOOR_AIM_MIN`), slagområdet (`inSwingArea`) og hva som må snus for at en flyttet dør slår og henger som før (`flipsToKeep`). Tekstildørens stilling gir `textileDoorPose` (`domain/textile/door.ts`), som kalkylen og flyttingen bruker; et drag av dørgrepet, Flex eller tekstil, går gjennom `doorMoved` i `ui/editor/plan/grips.ts`. Flex-døra lager den med `openingPose` (`domain/doors.ts`), tekstildøra i `doorBuilds` (`calc/textile/door.ts`, `pose`). Planen tegner bladet og slaget for begge med `editor/plan/layers/DoorMark.tsx`; lagring, deler, 3D og kalkyle er hver dørs egne. Tekstildør (X21): en egen seksjon (`Variant.textileDoors`, `TextileDoor`: to tegnede punkter, slag, hengsel og egen dekor a/b); `domain/textile/door.ts` leser karmene av hva som står i punktene (`textileDoors`: tekstilvegg i linje eller hjørne, 194, Flex-stolpe, egen 194), `doorEnds`, `doorLinks`, setter, snur og fjerner dører, og `carryDoors` (kalt i `ui/editor/edits.ts`) lar døren følge veggene som er karmene (`placeGroup` i `domain/joints.ts` flytter den med gruppen). Linjen en dør går ut langs fra en veggende (rett fram eller svingt i et hjørne) er `doorOut` i `domain/textile/posts.ts`, karmenes tegnede punkter `doorPoints`, høydekravet `tooLowForDoor`, sidene fra veggen den settes ut fra `facesFrom`, og en ny dør med sikte `withNewDoor`, hvert ett sted. Filversjon 9 (døren på veggens ende) leses av `textileDoorsOf` i `persistence/migrations/v9.ts`. Hva blad og
overstykke bygges av står i `calc/textile/door.ts` (`doorBuilds`, `Production.doors`), linjene i `textileDoorLines`. Duken på dør og overstykke (hele døren eller én flate, `TextileDoor.header` bare der overstykket er ulikt) står i `domain/textile/doorDecor.ts` (`updateDoorFace`, `doorFaceOf`, `wholeDoorFace`, siden et klikk treffer `doorFaceAt`); pillen er `textileDoorPill` (`editor/plan/pill/door.tsx`) og skuffen `editor/plan/TextileDoorDrawer.tsx`.

**Ny Foga-del eller ny tekstilvariant (LED, kube):** delen i `foga/parts.ts` (art.nr, snitt og slitasjegruppe
`kind`; LED og trafo får egen gruppe når levetiden er kjent). Byggereglene i oppskriften (`foga/recipes.ts`): en
dypere LED-ramme er en egen `TextileFrameRecipe` med samme form, en kube er en ny montering ved siden av `wall` og
`feet`. Rammens deler telles i `calc/textile/common.ts` (`frameParts`), så plukklisten og kalkylen følger med. I
kalkylen trenger hver løs del en prisartikkel i `cost/itemDefs.ts` (`ITEM`, listen i `itemDefs(regler)`, og oppskrift og tid i
`EXAMPLE_RECIPES` og `EXAMPLE_TIMES`) og en plass i `LOOSE_ITEM` i `calc/textile/lines.ts`; det motoren ikke finner en
pris for, får ingen kost og merkes i kalkylen. Kjøpt til jobben (Samba-duk) legges i egne innkjøp (`cost/own-list.ts`, ekte priser bare i
kostgrunnlaget). Regel og kilde føres i `docs/byggeregler.md`.

**«Fin» (én bryter for alt, Bjørn 15.11.2026):** `ui/editor/fine.tsx` (`FineContext`, `useFine`), eid av `App.tsx`. Hvordan et trykk leser Fin og Fri (bryteren, eller Shift og Alt holdt): `fineKeys` i `ui/editor/fineKeys.ts`, for plan, skuff og 3D. `FinBtn`
(`editor/plan/quick/parts.tsx`) er bryteren i pennenes hurtigvalg og i pillene til rom og takdrager; planen gir den til pekeren
som `PointerCtx.fine`, 3D som `PointerProps.fine`. Den gjelder som Shift.

**Grep på noe valgt (felles grepsystem):** stegene og letingen etter lengste lovlige steg er i `domain/grips.ts` (`furthest` i hele steg fra der det står, `gridMoves`/`furthestOf` når draget skal lande på rutenettet, som rommets flytt, R5).
Hva som har grep (rom R8, disk K14), hvor de står og hva et drag lagrer, står i `ui/editor/plan/grips.ts` (`GripOn`, `gripsOf`, `dragGrip`, `gripHint`):
nytt objekt med grep legges til der, med en ren domenefunksjon som gir objektet etter draget (som `gripPodium` i
`domain/podiumGrips.ts` og `gripRoom` i `domain/roomGrips.ts`). Resten er felles: treff `hits.grips`/`hits.gripAt`, draget `editor/plan/pointer/grip.ts` (Velg i
`select.ts`, pennen i `usePlanPointer.ts`), forhåndsvisningen `gripTarget` i `editor/plan/next.ts` (`erased` skraveres,
grunnen i hintet) og tegningen `layers/Grips.tsx` (rund på side, firkant i hjørne, større rund med fire piler for
flytt, rund pil for roter). Hvilke grep pennen i hånden viser og tar, avgjør `gripWith` (Velg alle unntatt flytt;
Disker og podier diskens, Vegg rommets). Når en penn velges, beholdes det den har grep for (`keptFor`: rom for Vegg,
disk for Disker og podier), og et rom en redigering eller et drag lukker, velges (`ui/editor/useCloseRooms.ts`, R3). Et flyttegrep (`GripOn` type `move`) starter samme drag som Velg (`room`/`object` med
`grip: true`, så et klikk ikke velger). Endegrep (`end`) på alt som tegnes som en strek (Bjørn 7.12.2026: grepet
virker på formen, produktet sier hvor det kan stå og stegene) er én tabell, `LINE_ENDS` i `ui/editor/plan/lineEnds.ts`: per
type (innervegg `domain/wallEnds.ts`, frittstående tekstil `stretchFreeTextile`, ramme på vegg `stretchFrame`,
takdrager `stretchInnerBeam`) hvilke ender som har grep, finsteget, om Fri gjelder, strekket, nei-teksten, hintet og
pennen. `dragEndGrip` i `ui/editor/plan/grips.ts` er én drag for alle; strekkene bruker `movedEnd` fra `domain/grips.ts` og
`onStand` fra `domain/geom.ts`. Ny strek-ting med endegrep: én oppføring i `LINE_ENDS`. Flyttegrepet på en strek (vegg, frittstående tekstil,
takdrager med Takdrager-pennen) starter Velgs drag gjennom `LINE_MOVES` i `ui/editor/plan/pointer/grip.ts`, og alle dører har
ett grep (`GripOn` `door` med `door: 'flex' | 'textile'`) med pennen, hintet, hva den snus med og draget i `DOOR_MOVES`
(`ui/editor/plan/grips.ts`); de deler `doorMoved`/`backOff`. I 3D viser `editor/scene3d/grips.ts` de samme
grepene som Velg (`sceneGrips`: på toppen av det de flytter, like store på skjermen), og en `grip`-drag i
`editor/scene3d/pointer/drag.ts` lagrer det `dragGrip` gir, direkte, fra skissen ved trykket. Rotergrepet (`rotate`) går gjennom `dragGrip` som de andre: vinkelen rundt
midten (`turnOf`) i steg av 90 eller 15, lengste lovlige med `furthest`, `rotateObject(v, ctx, id, by)`.

Kobling mellom innervegger og frittstående tekstilvegger (byggeregler M1–M5): `domain/joints.ts`. `groupOf` leser
gruppen av hvor delene står (en ende på den andre, bare vegg med vegg og tekstil med tekstil), og om en veggruppe er
forankret i en standvegg; ingenting lagres. Hva som kan stå hvor er fysisk volum (F1, F2): `blocked` og
`wallClearance` i `domain/textile/free.ts`. Hva hver ende av en frittstående tekstilvegg står mot (fri, 92LTX, 194,
dørkarm, stopp mot vegg) og hvor langt rammen kortes eller går forbi punktet, står ett sted: `runEnds` i
`calc/textile/ends.ts` (`RunEnd`). Kalkylen, pillen og grepene leser rammen gjennom den, så de viser samme lengde.
Fotplater mot støtteplater, føtter og andre tekstilveggers fotplater (F2) leses av kalkylens utlegg: `calcContext`
lager én `Floor` (`floorOf` i `calc/footPlates.ts`), og `footClashes`/`newFootClash` er rene funksjoner over den; i
appen gir `floorOfVariant` (`ui/grunnlag.ts`) den fra samme hurtigbuffer som fotplatene møbler holder seg unna. En
tekstilvegg i en disk eller et møbel finnes av `framesInObjects` (`domain/objects.ts`), med rammen fra `frameRect`
(`domain/textile/free.ts`); et drag av tekstilvegg rundes med `textileStep` (M2). `guarded` i `ui/editor/edits.ts` avviser en endring som gir et nytt slikt treff, og `refused` gir
meldingen onEdit viser, som for D7.
Av og på vegg (X13) står i `domain/textile/mount.ts`: `mountDrag` (magnet 300 mm), `unmountDrag` og `loosenMounted`
(«Løsne» i pillen på tekstil på vegg). `moveGroup` flytter en fri gruppe som én ting (dører, folie, hyller og tekstil på veggene går med).
`moveWall` (`domain/edit.ts`) og `moveTextileGroup` (Velg-drag i `pointer/freeMove.ts`) bruker den; en forankret
gruppe tar flyttet opp i naboene som ender på det som dras. `magnet`/`moveGroupNear` lar en fri gruppe hoppe inn på en del innenfor 300 mm (M4), og `alone` er «Løsne» for innervegger (M5: `PlanSelection.loose`, `LooseBtn` i `pill/parts.tsx`) og Alt + dra for alle i `pointer/usePlanPointer.ts`). Grepene (M6) står i `domain/groupGrips.ts`: hjørnegrep (`cornerGrips`, `dragCorner` skyver hver arm med `slideWall`/`slideTextile`), rotergrep (`turnGroup` via `placeGroup`) og flyttegrep; `ui/editor/plan/grips.ts` viser dem (`groupGrips`) med typene `corner`, `turn` og `move` med `what: 'wall' | 'textile'`; endegrepene `end` med `what` en nøkkel i `LINE_ENDS` (`LineKind`).
Dørgrepet (`door`, D8) flytter en valgt dør dit pekeren drar den: den tas ut og settes inn igjen som pennen ville satt den, med `moveFlexDoor` (og `moveTextileDoor` for tekstildøra, `textileDoor`) i `editor/plan/pointer/opening.ts`. `moveOpeningAlong` i `domain/doors.ts` legger en dør utenfor hele meter langs veggen og brukes nå bare av testene for D8.

**Standen i halve meter (V14):** `Stand.width/depth` er hele og halve meter. Rutenettet starter i 0 bak til venstre;
den siste ruta mot høyre og fronten er resten ut til kanten. Bruk `cellAt` (ruta et punkt ligger i), `cellsUpTo` (alle rutene langs en side) og `metreLines`
(metrelinjene inne i standen) i `domain/grid.ts`, aldri `Array.from({ length: W })` eller `W - 1`; standkanten er en
linje (`nearestEdge`, `onMetreLine` for mål, Tøm og takdrager utenfor rasteret). Et drag i hele meter tar halvmeteren
som siste steg med `toEdge` (pensler i `runDraw.ts`, Tøm i `snapGrid.ts`). Størrelsen vises med `standSize` i `ui/names.ts`.

**Veggens moduler (D8):** `moduleSpans` i `domain/grid.ts` er eneste kilde: hele meter fra `from`, kort rest sist, og
`Wall.breaks` der en dør utenfor hele meter har sin 1000-modul. Modulnummer er indeks, ikke meter: bruk
`moduleStart`/`moduleEnd`/`moduleEnds`/`moduleAt`/`moduleCc`, aldri `i` eller `Math.floor(t)`; et drag over moduler
`moduleMovedBy` (hyller i veggriss og 3D). Bruddene settes bare i `replaceWalls`
(fra der åpningene begynner; `add` for en dør satt etter meter), `fitBreaks` i `ui/editor/edits.ts` rydder etter en endring.

## Per produkt

### Vegger (standvegg, innervegg)

- Modell: `Wall` · `domain/walls.ts` (bygde moduler, delt der en vegg møter mellom stolpene med `whole` og `wallParts`, delene per modul `splitParts` og stolpene `postOffsets` (V10), standvegg, standardtakdrager av/på, vegggeometri som
  `defaultSwing`, `doorAllowed`, `isPerimeterWall`) · `domain/edit.ts` (tegne, viske, flytte, farge) · `domain/replaceWalls.ts` (nye vegger, dører, tekstil, dekaler og hyller følger med) · `domain/plateDecor.ts` (farge per plate og dørblad, `ownPlate`) · `domain/grid.ts` (moduler og nøkler, `onSpan` for punkt på et vegg- eller dragerstykke)
- Hevet vegg (V18–V22): én høyde per vegg, lagret som toppen `Wall.top` (mm fra gulvet, utelatt = standard 2540; Bjørn 7.12.2026), satt med `setWallTop` i `domain/raise.ts` fra «Høyde» i veggskuffen og høydegrepet. Alle leser toppen gjennom `wallTop`, høydene gjennom `wallTops` og lengden på 94 som skjøtes på gjennom `raiseLen` (`rules/rules.ts`), aldri regnet ut lokalt. Hvordan en modul står fra stolpefoten og opp (stolpestykker, skinner og felt med platehøyde) gir seksjonsklossen `wallSection` i `foga/section.ts` (skinnene over skjøten `raiseRails`, V25; plater vi kapper `cutInto`, V24) (motor 2, Bjørn 7.12.2026), også for lav vegg (V23: `BuiltModule.low`, stolpene fra den felles stolpetellingen `wallPosts` i `domain/walls.ts` (én regel for alle høyder: den høyeste modulen i punktet bestemmer, og en takdrager som ender på en stolpe gjør den hel; `lowPostsIn`/`raisedPostsIn` plukker ut lave og hevede; takdrager legges mot `beamWalls`, uten lav vegg; hva et produkt krever av modulen det står på eller i, står i `WALL_NEEDS` i `domain/wallNeeds.ts` (takdrager og dør: hel stolpe), og alle spør `takes(modul, 'beam' | 'door')` i stedet for å spørre om veggen er lav), lysåpningen `felt(…, wall)` i `domain/faces.ts` for print og dekal (veggrisset leser kalkylens snitt; `calc/built.test.ts` holder de to like) og `storeyTop` i `rules.ts`, hyllenes høyeste `shelfTop` (`domain/shelves/model.ts`), rammens høyde `lowFrameHeight` (`domain/textile/inFrame.ts`), trinn i én vegg `setFeltTop` (`domain/raise.ts`), pennens høyde `Brush.top` til `paintWalls`, høydene `wallTops`/`lowPosts`/`isLow` i `rules.ts`, linjen `lowLines`, kost `ITEM.post(lengde)`/`ITEM.plate(b, h)`); platen i det øvre feltet (`raisePlate`, `upperFelt` i `domain/faces.ts`, printfilen i `calc/textile/production.ts`), veggrisset og 3D leser den derfra; en vegg rundt et rom har sin egen topp som andre vegger; per modul `BuiltModule.raise`, stolpene `wallPosts` (`domain/walls.ts`, i `Built.wallPosts`); delene `raises` i `calc/bom/fromVariant.ts` (alle moduler, også arrangørens) og `calc/bom/engine.ts`, øvre plate `raisePlate` i `foga/plates.ts`; linjen `raiseLines` i `calc/lines/walls.ts` (6124), kost `ITEM.raisePost`, `ITEM.plate(b, h)`, `raiseModule` og 292-skinnene i `cost/itemDefs.ts`
- Øvre felt på hevet vegg (V20): adressen `upperLocal` (`domain/grid.ts`), fargen `colourUpper`/`uncolourUpper` og flyttingen i `carryDecor` (`domain/plateDecor.ts`), `paintUpper` og `ClearAt.upper` (`domain/paint.ts`); print og dekal `Foil.upper` med feltet `upperFelt`/`wallUpperFelt` (`domain/faces.ts`), `foilFelt`/`inBand` (`domain/decor.ts`), `printPlate(…, upper)`, `fillUppers` og `stretchCropsHigh` (`domain/print.ts`). I skuffen `PlanSelection.upper`, `pickUpper` og `paintAt(…, up)` (`editor/plan/wallDrawer/paint.ts`), valgt og malt i `WallElevation.tsx`
- Vaier på hevet vegg (S9, S10): hvilke stolper i `calc/wallWires.ts` (`wallWires`, `wallHolds`), linjen `wireLines` i `calc/lines/feet.ts` (4300), `CalcResult.wires`; tegnet i plan med `WireMark` (`editor/plan/layers/BeamLayer.tsx`), i veggriss (skuff og arbeidsordre) lest fra kalkylen (`wiredPosts`, og fotplatene `platedPosts`/`footPlatesAt`, i `editor/plan/raiseDrawing.ts`, tegnet av `Raise` og `Posts` i `editor/plan/elevation.tsx`), i 3D i `editor/scene3d/build/frame.ts`. Høyde (kostregel 6): `CalcLine.top`, ekstra minutter `atHeight` i `calc/height.ts`, lift `liftCost` i `calc/summary.ts`
- Kalkyle: `calc/lines/walls.ts` (vegglinjer, arrangørens standvegger) · `calc/lines/swaps.ts` (platebytte) · hvem
  som betaler: `calc/context.ts` · `calc/bom/fromVariant.ts`
- Plan, 3D, skuff: `editor/plan/layers/WallLayer.tsx`, tegne `editor/plan/pointer/run.ts` (ett tegneverktøy for vegg, tekstil og takdrager, Bjørn 14.11.2026: `domain/runDraw.ts` med aksen fra disken `domain/drawAxis.ts`; modulen penselen viser `shownModule` (Fin er det fineste steget produktet bygges i, per penn i `runStep` i `pointer/run.ts`: 250 for vegg, 500 for takdrager; tekstil med Fin 500 på 500-nettet og med Fri 10 mm fra 250-prikken nærmest trykket (`fromNode`), i enheter på 10 mm (`step` i `RunDrag`, `textileFine`) så Fin og Fri kan byttes under draget; prikkene i `PlanView.tsx` er nettet pennen tegner i, der `drawTextile(…, step)` lagrer hele meter, Fin standardlengder på vegg (`standardEnd` i `domain/textile/fixings.ts`) og 500-steg frittstående (`onSteps` i `domain/textile/limits.ts`; kalkylen bygger rammen på streken, `freeTrims`) eller Fri fri lengde; 250 med Shift eller Fin, `fine` og `free` (Fri eller Alt) fra `usePlanPointer.ts` til `next.ts`), rebase som disken; det alle tegnepensler deler (trykket, når det blir et drag, «Fin» på pennen) i `editor/plan/pointer/draw.ts`, også for disken; forhåndsvisningen mens man drar regnes fra draget selv i `next.ts`, som for disken; en ny pensel, for eksempel snekkervegg, legger bare til hva den lagrer i `run.ts` up), viske `editor/plan/pointer/stroke.ts` (Tøm, streken fra `strokeFrom` i `domain/snapGrid.ts`); en strek over vegger legger bare til resten `uncoveredRuns`, Tøm langs en strek `modulesAlong`, begge i `domain/grid.ts`; knappene `FinBtn` og `FriBtn` (`TextileSteps` for tekstil, i pennen og pillen) i `editor/plan/quick/parts.tsx`, tilstanden i `ui/editor/fine.tsx`), dra `pointer/wall.ts`, farge plater på vegg som står med veggpennen `pointer/plates.ts` (klikk én plate, dra langs veggen flere; forhåndsvisning via `editor/plan/next.ts`; tester i `plates.test.ts`) · `editor/scene3d/build/walls.ts` (plater og dører), `editor/scene3d/build/frame.ts` (stolper, justeringsfot, fotplater med 795) · `WallDrawer.tsx`, `drawerParts.tsx`, `elevation.tsx`
- Veggskuffens deler i `editor/plan/wallDrawer/`: `focus.ts` (hva skuffen viser for det som er valgt: dør, ramme, dekal, hylle, felt eller hele veggen, og siden farge eller hyller; ren, med tester), `useWallTools.ts` (malingsverktøy, motiv, side og hyllepensel mellom tegningene), `panels.tsx` (panel for farge og print, tekstil, dekal, dør og feltets farge), `fittings.tsx` (Hyller og heng, valgt hylle),
  `WallElevation.tsx` (tegningen, slipp fra hyllen og hva som får henvisning), `ElevationDims.tsx` og `elevationMeasure.ts` (veggrisset: tekstil og print på siden, overskrift, modulkjede, høyder, plasseringsrad, stagkjede og henvisningslinjer, tekstilrammen slik den bygges i `textileDrawing`, med tester; kjedene med `editor/plan/DimChain.tsx`; selve rammen med stag, skjøt og notat før motiv: `TextileFace` i `editor/plan/elevation.tsx`, platen med skinner `Plate` der også, delt med arbeidsordrens `ShelfElevation`, teksten i `ui/editor/textileNote.ts`, i 3D `editor/scene3d/build/note.ts`), `editor/drag.ts` (dra og endre størrelse på ramme og dekal), `paint.ts`
  (malerspann og malerkost), `face.ts` (sidens navn og rom inntil)

### Takdragere

- Standard: `calc/beams/beams.ts` (`variantBeams` setter sammen alle tre) · felles for alle utleggene: `calc/beams/beamSegments.ts` (`BeamSegment`, `BeamLayout`, deling etter T2 og `onSegment`), så utleggene ikke importerer hverandre
- Innvendige (tegnet av kunden): modell `InnerBeam`, redigering `domain/innerBeams.ts` (alt som flytter eller strekker går gjennom `relaid`, som sier nei langs vegg eller drager), utlegg `calc/beams/innerBeams.ts`; hele og halve meter (T8): pennen tegner i 500 med Shift eller «Fin» (`BEAM_UNIT` i `domain/runDraw.ts`, `runStep` i `pointer/run.ts`), endegrep `stretchInnerBeam` (`editor/plan/grips.ts`, også i 3D); dra i plan og 3D med `dragBeam` (`ui/editor/drag.ts`): hele meter, med Shift eller «Fin» (én bryter for alt, `ui/editor/fine.tsx`) 50 mm på tvers (`shiftInnerBeam`, T15) og halve meter langs; standarddragerne den ikke kan ligge langs: `standardRuns` i `calc/beams/beams.ts`; mållinjer `calc/beams/beamOffsets.ts` (utenfor rasteret og fri halvmeter-ende) tegnet med `DimChain` i `layers/BeamLayer.tsx`, på arbeidsordren for alle (`beamMeasures`) (T15)
- Halv meter skjøtes på (T18): `beamSpecs` i `calc/bom/fromVariant.ts` deler en lengde på n,5 m i n m og en 500 (`joined`), skjøten 92 × 80 i `calc/bom/engine.ts` (`RECIPES.beam.half`), kost `ITEM.beamHalf` i `cost/itemDefs.ts`
- Støttedrager på lange standvegger: `calc/beams/supportBeams.ts`
- Vegger hvor som helst i 250-rasteret mot dragerne (vegg langs, kryss i stolpe eller mellom stolper, T4, T11, T17): `calc/beams/wallLines.ts`
- Kroker i 01, enveis og toveis (der en drager henger på en annen, eller på en vegg mellom stolpene, T15): `calc/beams/beamHooks.ts`, plukk i `calc/bom/engine.ts`, 3D i `editor/scene3d/build/frame.ts`
- Hevet over tekstilvegg eller over en vegg uten stolpe (skjøtet stolpe og krok, hel lengde over et annet nivå T16, T17; høyden og tatt bort over høy tekstil T19, `BeamLift.length`/`removed`): `calc/beams/beamLift.ts` (`withJoins`), linjen `beamLiftLines` i `calc/lines/beams.ts`, 3D i `editor/scene3d/build/frame.ts`
- Linjen og hvem som betaler: `calc/lines/beams.ts` · `calc/context.ts` (`organiserBeams`)
- Plan og 3D: `editor/plan/layers/BeamLayer.tsx`, tegne `editor/plan/pointer/run.ts`, dra `pointer/beam.ts` · `editor/scene3d/build/frame.ts` (en tegnet drager er valgbar som `pick.beamId`), dra i 3D `editor/scene3d/pointer/drag.ts`

### Fotplater (støtteplater)

Tre filer med «support» i navnet, med hver sin jobb:

- `foga/supports.ts`: den felles regelen (minst to fra 1 m, maks 3 m mellom, en ved hver fri ende)
- `calc/wallSupports.ts`: fotplater under systemvegg som står fritt (bruker regelen); to hele 2000-spenn kan stå 4 m (`pair`, S3)
- `domain/wallProducts.ts`: produktene som tegnes som systemvegg (vegg og gjerde, `Wall.product`): spennet per produkt (`spanOf`, `allSpans`), gjerdets stolper (`fencePosts`) og navnet i pille og skuff (`innerWallName`); `domain/fencePosts.ts`: gjerdet lagt rundt takdragerstolper i linjen (`fitFencePosts` i `settle`, stolpene fra `beamPostsOf` i `calc/beams/beams.ts`)
- `calc/beams/supportBeams.ts`: støttedrager, ikke fotplater (hvor en lang standvegg trenger en takdrager)
- Også: `calc/textile/free.ts` (fotplater under frittstående tekstil), `calc/beams/innerBeams.ts` (under innvendige takdragere)
- Linjen: `calc/lines/feet.ts`

### Teppefliser

- Modell: `FloorTile` · `domain/floor/tiles.ts` (fliser og celler) · `domain/floor/brush.ts` (penselen: størrelse,
  Auto, viske) · `domain/floor/edit.ts` (kutte fliser og baner)
- Kalkyle: `calc/lines/floor.ts` (gulvlinjer, `tileCounts`, gulvbeskyttelse)
- Plan, 3D: `editor/plan/layers/FloorLayer.tsx` (omrisset per produkt i `editor/plan/floorOutline.ts`), pensel `editor/plan/pointer/floor.ts` og `floorBrush.ts` · `editor/scene3d/build/floor.ts`. Ingen skuff, bare panelet (`editor/panel/sections/FloorSection.tsx`)

### Engangsteppe

- Modell: `FloorTile` med `roll`, `fill`, `split` · `domain/floor/lanes.ts` (baner, `rollPieces`, `rollUsage`) ·
  `domain/floor/rollFill.ts` (Fyll med forslag, `fillCarpet`, `carpetClick`) · `domain/floor/edit.ts` (snu, forlenge og
  fjerne én bane)
- Kalkyle: `calc/lines/floor.ts` (`rollLine`)
- Plan, 3D: `editor/plan/layers/FloorLayer.tsx` (Offcut, LaneMark), pensel `editor/plan/pointer/carpetFill.ts` (kosten: dra et område, klikk `carpetClick`) · `editor/scene3d/build/floor.ts` · skuff `CarpetDrawer.tsx`
- Kappliste: `ui/cutList.ts`, brukt av skuffen og `WorkOrderPage.tsx`

### Tekstilvegger (43TX)

Alt tekstil ligger i to mapper: `domain/textile/` og `calc/textile/`.

- Én type: hver tekstilvegg er et løp `Textile` (`from`/`to` i planen, side A og B, høyde; den står alltid på gulvet) i
  `Variant.textiles`. Montert leses av plassen mot en Flex-flate (`domain/flexFaces.ts`: `FlexFace` med verten, linjen og
  hvor langt ut flaten står, `mountOffset` = flaten + en halv ramme; `byFace` er det ene målet av et løp mot en flate,
  som `onFace` (står på flaten), `nearestFace` (magneten, M4, for vegg og disk) og `faceToward` (siden som vender ut)
  bygger på; en systemvegg gir én flate på hver side,
  `wallFaces`; en disk én flate per lukket side, `counterFaces`, K24), X1, X13, M1. Rammer på disk:
  `domain/textile/onCounter.ts` (`settleCounterTextiles` legger dem kanonisk per strekk, `carryCounterTextiles` lar dem
  følge disken, `addCounterTextile` for pennen, `counterFaceNear`/`mountOnCounter` for magneten når en frittstående dras inn (`counterMountDrag` i `mount.ts`), `loosenCounterTextile` for Løsne, `framesOnSide`/`framedParts` for rammene på en side og delene de dekker (`covers`, samme test som strekkene): ingen print eller dekal der, `clearFramedDecor` i `domain/podiumDecor.ts`, og skuffen og arbeidsordren tegner dem via `elevationFrames` i `podiumView.ts`; `framedStretches`/`counterBuildIn` gir disken uten plater der rammen er koblet med bruer, og kalkyle, plukkliste, plateregister og 3D leser den, mens `counterBuildOf` alene er formen); disken rammen er montert på lagres
  (`Textile.counter`), for plassen skiller den ikke fra en fri ramme inntil disken, regnet som frie rammer med `mount: 'disk'` (`calc/textile/free.ts`
  `counterFrames`). For vegg i `domain/textile/mounts.ts` (`mountOf`, `MOUNT_OFFSET`): `wallTextiles` gir rammene på vegg som visningen `TextileWall` (vegg, side, spenn langs
  veggen, aldri lagret), `freeTextiles` de frittstående (`FreeTextile` = `Textile`), og `withOnWall`/`putOnWall`/
  `withOnFeet` skriver dem tilbake. En endring som skriver de frittstående på nytt, beholder alle der `standsFree` er
  usann (på vegg eller disk). `carryTextiles` (i `ui/editor/edits.ts` `edited`) lar veggendringer ta med rammene sine.
  Av og på systemvegg (X13): `domain/textile/mount.ts`, samme id
- Ramme på vegg som kobling (X19): `domain/textile/fixings.ts`. `endBlocks`/`endReach` sier hvor langt en ramme har plass
  forbi en veggende (gangen, vegger og rammer på tvers), `fixingPosts`/`fixingProblem` hvor den festes (520 eller
  plassholder `kobling-tbd`). `faceRoom` og `faceProblem` i `domain/textile/inFrame.ts` bruker dem; `freeSpans` er fortsatt
  spennet mellom stolpene som «Fyll» fyller. Kalkylen velger festene i `calc/textile/production.ts` (`wallFixings`).
  Prosjektets side og luft: `domain/textile/asBuilt.ts` (`asBuilt`) flytter rammeender ved en stolpe; kalkylen
  (`calcContext`, `production`, `placeFrames`) og planen leser standen gjennom den. Skissen lagrer rammen med standardinnstikket
  (`MOUNT_INSET`). Standardlengder, 1 m-gapet og X8-slakken etter reglene: `textileFrameOf` i `foga/recipes.ts`.
- Hjørner (X7, X23): hvilke hjørner som er 92LTX og hvilke som er 194, avgjøres ett sted: `cornerReason` og
  `textilePosts` i `domain/textile/posts.ts` (92LTX der hjørnets utside ses: duk på siden bort fra den andre rammen,
  ikke mot en vegg; ellers 194: bare sett innenfra, ulik høyde, dørkarm, T). `cornerEnds` i
  `domain/textile/corners.ts` er endene i en 92LTX, `joinedEnds` alle ender som er koblet i et hjørne uansett profil
  (grupper som dras sammen). Rammer på vegg kobles i `coupleCorners` (i `withOnWall`) og leses tilbake i `cornerLine`,
  `settleCorners` i `ui/editor/edits.ts` `settle`; enden mot en 194 kortes i `placeFrames`/`framePosts` og i `production`
  (`ProductionPiece.trim`). Hjørnepillen: `freeCorners` i `domain/textile/cornerJoin.ts`, `freeCornerPill` i
  `editor/plan/pill/wall.tsx`, valget `corner` i `selection.ts`. «Løs opp» (X24): `loosenCorner` i `calc/textile/loosen.ts` flytter rammen som viker av, så langt `runEnds` sier at den løse enden står inn, og faller tilbake på løs ende der flyttet hindres. `loosenFrame` (samme fil) er den andre inngangen: «Løsne» på en valgt frittstående ramme (`LoosenFrame` i `pill/parts.tsx`, `TextileActions.tsx`) løser hvert punkt `frameCouplings` gir, med rammen som `yielder` i `setLoose`. `setLoose` i `cornerJoin.ts` lagrer
  `Textile.loose` (og `TextileWall.loose` for rammer på vegg); løse ender kobles ikke i `nodeEnds`, `coupleCorners`
  (`looseWallCorners` gir punktet tilbake), `posts`, `cornerEnds` eller `runJamb`, og `runEnds` (`calc/textile/ends.ts`)
  bygger dem: den korteste stopper der fotplatene går klar av den andres (i en T etter veggens `supportPoints`), den andre får fri ende.
- InFrame på systemvegg: `domain/textile/inFrame.ts` (ledige spenn, legge til, endre, flytte, `stretchFrame` for
  endegrepene, X12)
- Høy tekstil (X14, X15): høyden opp til `rules.textile.maxHeight` i `updateTextile`; rammen i høyden (skjøtet stolpe,
  stag, 92LTX `postPieces`) i `calc/textile/common.ts` og `free.ts`; vaier over veggtoppen `ProductionPiece.wires`
  (`calc/textile/production.ts`), plukket via `textileWires` (`calc/bom/fromVariant.ts`) og linjen `wireLines`
  (`calc/lines/feet.ts`); forslaget «Hev veggen til …» `raiseFor`/`raiseUnder` i `domain/raise.ts`, regnet ut én gang i `useRaiseOffer`
  (`editor/plan/raiseOffer.ts`) og vist av `RaiseOffer` (`editor/plan/pill/RaiseOffer.tsx`) og `TextileSettings`; det pillen ellers gjør med en tekstilvegg, i skuffens fot: `editor/plan/TextileActions.tsx`; takdrageren over (T19) `liftLength`, `liftClear`, `beamNote` og `beamGone` i
  `calc/beams/beamLift.ts`
- Nabo (N1, V20): `domain/neighbour.ts` (`neighbourNotes` for hevet vegg og høy tekstil nær en parallell nabogrense,
  `backToBack` for øvre plater i kundens farge mot nabo, brukt i `calc/context.ts` og `raiseLines`), vist i pillen
  (`withNeighbour` i `editor/plan/pill/wall.tsx`), hintet i vegg- og frittstående tekstilskuff og tilbudets forutsetninger (`pages/quote/QuotePage.tsx`).
  Ikke print mot naboen: `facesNeighbour` sperrer øvre felt i `foilBlocked` (`domain/decor.ts`), `whiteToNeighbour` gjør
  tekstilsiden hvit i `settle` (`ui/editor/edits.ts`), og `editNote` gir toasten i App
- Frittstående: `domain/textile/free.ts`; magneten `magnet` (`domain/joints.ts`), M4. Koblinger leses av nodene, ikke
  av hvor profilene står: `nodeEnds` i `domain/textile/mounts.ts` (en ramme på vegg kobler der streken ender på
  veggens linje, X11, X23); ingenting flyttes over på en rammeende lenger. Byggelaget: `builtEnds` (samme fil) er
  linjen en frittstående vegg bygges på, lik den tegnede unntatt der en tekstildør er tegnet til en systemveggs linje
  (`doorShift` i `domain/textile/doorShift.ts`, X23: døren og veggen som er karmen bygges 40 mm tilbake, nodene med).
  Kalkylen (`freeFrames`, `endCuts`, `cornerPosts`) bygger på den, og `FreeFrame.origin` sier hvor; plan og 3D leser
  rammen med `alongRun`. Det tegnede sjekkes mot døråpningen som tegnet (`drawnOpening` i `domain/textile/door.ts`),
  ikke mot den bygde
- Grupper i 92LTX-hjørner og systemvegg (X13, M4), i `domain/textile/mount.ts`: `groupMountDrag` (magneten tar en
  fri gruppe inn på veggflaten, armene langs vegg monteres) og `moveCornerGroup` (hele hjørnet følger et drag av hvilken
  som helst arm; en ramme holder gruppen på veggen til draget går forbi magneten), begge fra `dragFreeTextile` i
  `ui/editor/drag.ts`, `moveCornerGroup` også fra `unmountDrag`. Plass på flaten sjekkes med `fitsFace` (`inFrame.ts`), og en
  frittstående tegnet til en fri rammeende kobles i noden der (`nodeEnds`)
- Penselen for begge: `domain/textile/brush.ts`
- Veggflater og felt (deles med folie): `domain/faces.ts` · tekstil holdes gyldig etter andre endringer i
  `fitDecor` (`domain/decor.ts`)
- Kalkyle: én beregning for rammen, `runFrame` i `calc/textile/free.ts`, for begge monteringene (monteringen gir bare festet: 520 til stolpene etter fotplateregelen, eller fotplater). `calc/textile/placement.ts`: `placeFrames` flytter bare rammer som ikke er koblet (ulik høyde, X10), `freeTrims` sier hvor hver ende av en frittstående ramme står på streken: 20 mm inn i en fri ende (X8, halve sidetrekk og luft), på hjørnepunktet ved 92LTX, og stoppet mot en systemvegg (X11, `held`); en ramme på vegg med en T på midten deles i `settle` (`splitFramesAtTees` i `domain/textile/tees.ts`). Hel duk over en T (X23) legges på etter rammene i `wholeAcrossTees` (`calc/textile/across.ts`): `FreeFace.whole` på flaten som bærer duken, `joined` på de andre; tilbud, arbeidsordre, trykkfiler og 3D leser dukene med `fabricsOf`. Pennen lagrer streken (`drawTextile` i `domain/textile/brush.ts`, Fin i 500-steg med `onSteps`). `calc/textile/inFrame.ts` (rammemål og trykk), `calc/textile/free.ts` (frittstående: skinner, hjørner,
  fotplater, stag `bracePoints`, skjøt 609 eller 604), holdte ender i `heldEnds` (`calc/textile/production.ts`), `calc/textile/standard.ts` (X9: standard eller kapp, og nærmeste standardlengder til pillen), `calc/textile/common.ts` (full høyde, filnavn, og `FrameParts`: hva én ramme er bygget av, telt én gang og lest av både plukklisten i `calc/bom/engine.ts` og kalkylen i `calc/textile/lines.ts`; oppskriften `RECIPES.textileFrame` har monteringene `wall` og `feet`) · linjene: `calc/textile/lines.ts`, kost og pris fra motoren via oppskriftene i kostgrunnlaget (`cost/itemDefs.ts`) · produksjonsrader:
  `calc/textile/production.ts` (lager også folierader)
- Plan, 3D: `editor/plan/layers/TextileLayer.tsx` (rammene slik kalkylen bygde dem, `Built.textiles`; rammer på vegg med hjørnestolper: `editor/plan/layers/mountedFrames.ts`, kobling lest ved løpets node, 92LTX og 194 likt), pensel `editor/plan/pointer/run.ts` (det tekstilen lagrer: `editor/plan/pointer/textile.ts`), flytte frittstående `pointer/freeMove.ts` · `editor/scene3d/build/textile.ts`, dra i 3D `editor/scene3d/pointer/drag.ts`
- Skuff: `WallDrawer.tsx` med `editor/plan/TextileActions.tsx` (knappene for en valgt ramme) og `editor/plan/wallDrawer/drag.ts` (InFrame), `FreeTextileDrawer.tsx` (frittstående), `TextileDoorDrawer.tsx` (tekstildør)
- Grep i skuffens tegning og i 3D (X12, X14): `editor/plan/heightGrips.ts` (høydegrepet for alt som tegnes, tekstilvegg, diskseksjon og systemvegg (V19): hvor det står, hva det endrer, stegene, `dragHeight`), `editor/plan/elevationGrips.tsx` (`useElevationGrips`: høydegrep og endegrep for en valgt tekstilvegg, endene er planens `dragGrip`; `heightGrip` alene for veggen i veggrisset; mens det dras følger tegningen høyden etter skuffenes ene zoomregel i `frame` i `wallDrawer/elevationMeasure.ts`: fyll høyden, bredden som tak, gulvet stille, og hver skuffs minste høyde `minView`/`MIN_VIEW` oppå), `ElevationGrip` i `editor/plan/drawerParts.tsx` (ett grep for alle skuffer, også diskskuffen), i 3D `editor/scene3d/grips.ts` (`SceneGrip` kind `height`) og draget `height` i `editor/scene3d/pointer/drag.ts`; stegene `textileHeightStep` i `domain/textile/limits.ts`

### Print, dekal og farge

- Dekal: `Foil` · `domain/decor.ts` (folie og `fitDecor`) · veggflater og felt: `domain/faces.ts`
- Print med spann og kost: `domain/print.ts` · i veggskuffen: `editor/plan/wallDrawer/paint.ts` · i diskskuffen: `editor/plan/podiumDrawer/paint.ts`
- Malerspann og malerkost i alle skuffer: `editor/plan/paintTools.ts` (`PaintTool` bucket/brush, `usePaintTools` verktøy, farge og motiv, `strokeAt` den ene strøkregelen for spann og kost (skuffen sier bare hva platen er, `StrokePlate`), `brushTo` kostens regel, `applyFill` spannets toast, `useSweep` trykk og dra over platene, også på iPad). En ny skuff som farger plater bruker disse og `ColourSection`, ikke egne «Fjern farge og print» er ett viskelær i `ColourSection` for alle flater: `clearOf` (paintTools) kaller `clearSurface`/`hasOwnDecor` i domain/paint.ts med `ClearAt` (vegg/felt, dørflate, diskdel/lysåpning). Palett og motiv på én valgt plate (felt, dørblad, overstykke) går gjennom `pickOn` med samme `StrokePlate` som kosten (`wallPaint().pickAt` i wallDrawer/paint.ts).
- Farge per plate og dørblad: dekorregisteret `domain/plateDecor.ts` (`Variant.decor` på eieradresse, `colourPlates`, `setLeafRal`; `carryDecor` flytter fargene dit platene gikk etter hver endring, kalt i `ui/editor/edits.ts`, så en ny redigering trenger ikke flytte farge selv)
- Alle plater på standen (felles plateregel, trinn A, Bjørn 18.11.2026): `domain/plates.ts` (`standPlates`: veggfelt og deler, overstykke, dørblad, diskens lysåpninger og skyvedørblad, med adresse etter plan (`id`) og etter eier (`local`), mål, synlige sider og hva platen ikke tåler) og `foga/plates.ts` (hva en vegg- eller overstykkeplate kappes til, `modulePlate`; plukklisten teller alle plater gjennom én `putPlate` i `calc/bom/engine.ts`). Målingen av adressene ved redigering er `domain/plates.test.ts`, med hvor mange farger registeret bærer gjennom hver endring (trinn B1). Print og dekaler ligger fortsatt i `foils`, diskens farger i `SectionSide`
- Én regel for farge og print (Bjørn 18.11.2026): `domain/paint.ts` (spann over en side, farge på én plate eller ett dørblad, diskens plater (K6), veggpennen i planen, Fyll på hele standen med valget om print i toasten via `ui/editor/fillKeeping.ts`). Skuff, pille, planpenn og panel går gjennom den, aldri `setWallPlate` + `clearPrint` hver for seg
- Én fargerad og én seksjon (Bjørn 18.11.2026): `ralSwatches` i `editor/plan/swatches.ts` er veggfargene overalt (dock, piller, skuffens `PlatePalette`, arrangørens farge i standinnstillingene); `ColourSection` i `editor/plan/drawerParts.tsx` er «Farge og profilering» i vegg-, felt- og diskskuffen (tittel, verdi, pil, spann, kost, palett); `MotifRow` i `editor/plan/quick/parts.tsx` er motivraden i pillene og Profilering-hurtigvalget
- Kalkyle: `calc/lines/decor.ts` (folie, print-oppsett) · `calc/lines/swaps.ts` (platebytte) · `calc/textile/production.ts` (`foilRows`)
- 3D: `editor/scene3d/build/decor.ts` · teksturbuffer for motiver: `editor/scene3d/build/motifs.ts` · motiver `ui/motifs.ts` · dra inn: `ui/editor/dnd.ts` · motivpensel i planen: `editor/plan/pointer/decor.ts`

### Rom

- Modell (R1, Bjørn 11.12.2026: et rom er det vegger og en dør lukker): `Room` i `Variant.rooms` lagrer bare døren, siden av den og navnet. Gjenkjenningen er `domain/areas.ts`: `areas` finner alle lukkede flater linjene i planen lager (systemveggenes moduler, Flex-dører, tekstilvegger og tekstildører, med 40 mm rekkevidde mot en vegglinje, X22), `roomAreas` de med dør, `rooms`/`roomById`/`roomAt` rommene som står der, `onRim`/`roomSideOf` hva som er på kanten. Veggene rundt er vanlige vegger (ingen `Wall.room`). `domain/rooms.ts`: navn (`ROOM_LABELS`, standard Bakrom), `closeRooms` (nye rom etter en redigering, R3), `removeRoom` (bare romets egne vegger, R4), `addRoom`/`addDefaultRoom` (bare vegger som mangler, R1). `domain/outline.ts` (rettvinklet omriss, R2). Filversjon 10 (rom med egne vegger) leses av `roomsOf` i `persistence/migrations/v10.ts`
- Kalkyle: ingen egen, rommet er vegger; tilbudets romlinje leser `rooms` (`calc/summary.ts`, `onRim` for lm vegg rundt); en vegg langs en vegg bygger bare det som mangler (`Covered` i `builtModules`, R6)
- Plan, 3D: `editor/plan/layers/RoomLayer.tsx` (RoomMark), flytt `editor/plan/pointer/room.ts` og `dragRoom` i `ui/editor/drag.ts` (hele meter, 250 med Shift eller «Fin», `ui/editor/fine.tsx`) · flytte sider og hele rommet: `domain/roomSides.ts` (`moveRoomSides`, `moveRoom`: det som står på siden flyttes, en side som står tegnes ny i dørens profil, en vegg forbi hjørnet blir stående, en dør som står får vegg ved siden av seg, en side på en veggs linje tas opp i veggen med `mergeInLine`, R4, R7, R8, X22) · linjene alle streker leses som (vegg, tekstilvegg, dør; `cover`, `wholeLine`, `minus`, `spanClear`): `domain/lines.ts` · T med 194 der en vegg eller dør møter midten av en frittstående tekstilvegg: `teeAt`, `teeOrPost` i `domain/textile/tees.ts` · grep på sider og hjørner (R8): grepene og søket etter lengste steg på omrisset i `domain/areaGrips.ts`, rommets steg og `gripRoom` i `domain/roomGrips.ts`, `GripOn` `room` i `ui/editor/plan/grips.ts` · `editor/scene3d/build/rooms.ts`, dra i 3D `editor/scene3d/pointer/drag.ts` · `RoomLabel.tsx`

### Dører og forheng

- Modell: `Door` i `Variant.doors`, lagret der den står, lest i veggen som `Opening` med `openingsOf`/`withOpenings` (`domain/doorList.ts`) · alle dører, Flex og tekstil, som én liste: `allDoors` (D7) · `domain/doors.ts` (sette, tegne, flytte, snu, farge) · hvor en dør kan stå og hvilken vei
  den slår som standard: `domain/walls.ts` · `domain/roomSides.ts` (dører som følger rommet)
- Kalkyle: `calc/lines/doors.ts` (også `openingKey`, artikkelen en dør går på, som posisjonsnummerene bruker)
- Plan, 3D, skuff: `editor/plan/layers/WallLayer.tsx` (OpeningMark), pensel `editor/plan/pointer/opening.ts` · `editor/scene3d/build/walls.ts` · `WallDrawer.tsx` (`DoorPanel` i `editor/plan/wallDrawer/panels.tsx`), `DoorMap.tsx`, `DoorSettings.tsx`

### Hyller

- Veggtilbehør (hyller, festet med lås i 94-stolpenes kanal, Bjørn 9.11.2026): `domain/fittings.ts`
  (hvor tilbehør kan stå `fittingBlocked` H1/H6, stolpene `modulePosts`, feltene fra midten `fittingFelts`).
- Modell: `Shelf` (vegg, side, felt, høyde over gulv) · `domain/shelves/`: `base.ts` (hyllene på en side og i et felt), `model.ts`
  (høyde og lysmål, den ene sjekken for hvor en hylle kan stå `shelfFits` som alle redigeringer og `fitShelves` går gjennom, raden `shelfRow`, `offRow`, brettet i planen `shelfBox`,
  sidene med hyller `shelfFaces`), `edit.ts` (legge til `addShelf` og `addShelfRow` med høyden fra `penHeight`, en til
  (eller en rad til) `addShelvesAbove`, i et felt `addShelfToFelt`, raden flyttes, dras og slettes samlet med `moveShelves`,
  `dragShelves` og `removeShelves`, flytte eller kopiere til et felt `placeShelves`, kopi i nærmeste ledige felt
  `copyShelvesNear` (med stabelen: `feltShelves`), `spreadShelves` (Fordel jevnt), `fitShelves` etter hver redigering i
  `ui/editor/edits.ts`), `fill.ts` (fylle en hel side fra skuffen: `addShelfToFace` felt for felt, rad for rad,
  `addShelfRowToFace`), `corners.ts` (hvor en hylle kan stå `shelfBlocked`, også i innvendige hjørner og T-kryss
  `feltCorner`; hvilken plate hver hjørnehylle får og 01-skinnene `cornerLayout` (høyst tre per hjørne: korte 91 200 mm ut på hver vegg, og twins), skinnelengdene `railLengths`, alt utledet
  av hyllene som er tegnet), `brackets.ts` (knekter, plater og skinner `shelfBrackets`) · verdiene i `rules.shelf` og
  `RECIPES.shelf` (hjørner: `RECIPES.shelf.corner`), reglene H1–H13 i [byggeregler.md](byggeregler.md). Tegnet: platen
  langs veggen `shelfSpan`, knektene sett forfra `bracketSpans` (`ui/editor/plan/shelfFront.ts`), skinnene `FaceRails` i
  `ui/editor/plan/elevation.tsx` og `railBox` i planen, 3D i `editor/scene3d/build/shelves.ts`, hjørnene på arbeidsordren `CornerNotes`
  (`ui/pages/workorder/ShelfElevation.tsx`). Eksempel: `src/test/fixtures/12-hjornehyller.json`. Hyllene følger veggen i `replaceWalls` (`domain/replaceWalls.ts`) og `moveWall` (`domain/edit.ts`), også når et rom
  flyttes (`domain/roomSides.ts`)
- Kalkyle: `calc/lines/shelves.ts` (6311, fast pris per hylle, kost fra knektene, platene, monteringen og vareplukk én
  gang per ordre, prisartiklene i `cost/itemDefs.ts`) · plukklisten: `shelves` i `foga/structure.ts`, linjene i
  `calc/bom/engine.ts` (gruppen Hyller)
- Plan: penselen `{ kind: 'shelf' }` hører til sitt eget verktøy Hyller (`fitting` i `ui/editor/tools.ts`, H i verktøylinjen, hurtigvalget i `editor/plan/quick/fitting.tsx`, raden i
  `editor/panel/sections/EquipSection.tsx`) · klikk og rad `editor/plan/pointer/shelf.ts`, forhåndsvisningen `shelfTarget` i
  `editor/plan/next.ts` · tegnet `editor/plan/layers/ShelfLayer.tsx` (en stabel som ett brett med antallet, ×3; én del per stabel i forhåndsvisningen) · treff `shelfAt` i
  `editor/plan/pointer/hits.ts`, brukt av Velg (`select.ts`: veggens bånd velger veggen, brettet foran hyllen; dra og Alt + dra
  i `shelfMove.ts`) og Tøm (`erase.ts`) · høyden
  på brettet ved full detalj (viker når veggen selv er valgt) · målkjeden for valgte hyller utenfor brettene
  (`planDims` i `editor/plan/dims.ts`, veggens kjede bare når veggen selv er valgt) · valgt som `shelfId` på veggen, med raden
  unntatt `shelfOnly` (`chosenShelves` i `editor/plan/selection.ts`, brukt av plan, skuff og 3D), pillen i
  `editor/plan/pill/shelf.tsx` (Ned/Opp, Høyde med hurtigvalgene, Hylle til, Kopier, Bare denne); det pillen og skuffen gjør
  med valgte hyller i `editor/plan/shelfActions.ts`
- Skuff: «Hyller og heng» i `editor/plan/wallDrawer/fittings.tsx` (én seksjon per slag tilbehør: `FeltFittings` for et felt, `WallFittings` for hele siden; heng får sin seksjon her) og `ShelfPanel` der (Hylle til, Kopier, Kopier feltet, Fordel jevnt; hyllene i feltet velges i veggrisset), og et felt valgt ved klikk på en plate i veggrisset (`felt` i `PlanSelection`, `FeltPanel` i `panels.tsx` for siden Farge og profilering (platefarge, Print; Dekal i Profilering), `FeltFittings` for Hyller og heng, byttet med `FeltPage`, ← → bytter felt, spann og kost slipper feltet; viskelæret `clearSurface`), tegnet
  `ShelfFront` med usynlig gripeflate (`editor/plan/elevation.tsx`), hyllepensel i veggrisset `editor/plan/wallDrawer/shelfBrush.ts` (peker) og `BrushPreview.tsx` (dempet hylle, skravur, pille) med høyden og strøket i `domain/shelves/brush.ts` (`brushHeight`, `paintShelves`; med Shift `stackFelt`, `spreadFelt`), dra og Alt + dra `useShelfDrag` (`editor/plan/wallDrawer/drag.ts`), høydekjedene `shelfChains` (`elevationMeasure.ts`, tegnet i
  `ElevationDims.tsx`)
- 3D: `editor/scene3d/build/shelves.ts` (plate med usynlig gripeboks `shelf-grip`, 91F og 91FF fra omrisset i
  `build/profiles.ts`) · dra og Alt + dra i `editor/scene3d/pointer/drag.ts`
- Arbeidsordre: `pages/workorder/ShelfElevation.tsx`, ett veggriss per side fra `shelfFaces`
- Eksempelskisse: `src/test/fixtures/11-hyller.json`

### Disk (bardisk 6560)

- Oppskriften: `RECIPES.counter` (`foga/recipes.ts`), og hver profil, plate og topp med mål og plass i `foga/counter.ts`:
  `layoutBuild(recipe, layout)` bygger en disk av deler (`CounterLayout`: deler mellom knutepunkter og åpne strekk),
  finner knutepunktene og velger profil etter retningene de kobler (K8). Det er den eneste byggeren: 6560 er seksjonene
  `stockSections('6560')` (`domain/podiumStock.ts`) bygget av den, delt av plan, 3D og kost via `counterBuildOf`
  (`domain/counterShape.ts`). Reglene K1–K9 i [byggeregler.md](byggeregler.md). Profilene 92L og 93 i `foga/parts.ts`,
  omrisset i `editor/scene3d/build/profiles.ts`
- Katalogen: `counter('6560', …)` i `catalog/defaultCatalog.ts` (`Product.counter`: utvendig mål, fotavtrykket følger)
- Kalkyle: `calc/lines/objects.ts` (fast pris, kost fra prisartikkelen `ITEM.counter` i `cost/itemDefs.ts`, bygget av
  `counterBuildOf`). Plukkes hel, 1 stk (K1)
- Plan, 3D: omrisset (hel strek lukket, lys hårstrek åpen) fra `editor/plan/counterOutline.ts` i `CounterShape`, delelinjene i
  `editor/plan/layers/CounterLines.tsx` (fra `ObjectLayer.tsx`) · `editor/scene3d/build/counter.ts` (`buildCounter` tar en
  `CounterBuild`, kalt fra `buildObjects`; profilen i et knutepunkt dreies etter de lukkede sidene den har, `outward`),
  profilen snudd etter omrisset med `turnedProfile` (`build/profiles.ts`). Begge tegner i diskens egne koordinater og
  plasseres og snus utenfra (`toPlan`, `toLocal`, `turn` i `domain/counterShape.ts`). Om et møbel er en disk, sier
  `PlaceContext.isCounter`.
- 6560 settes ut som et ferdig oppsett i Disker og podier (K22, se under).
- Farge (K6): `PlacedObject.ral` er diskens, uten = som på lager (`counterRal`, `COUNTER_STOCK_RAL` i `domain/objects.ts`);
  hver lysåpning i en del kan ha sin egen, `SectionSide.ral` (`ralsOf`, `setPlateRal` i `domain/podiumFaces.ts`), som
  bygget gir videre som `CounterPlate.ral` (skyvedørens to blad samme). Strøkene går gjennom `domain/paint.ts`
  (`paintCounterPlates`, `paintCounterSide`, `paintCounter`, `paintAllCounters`). Planen fyller disken med diskens farge,
  risset (`ElevationPart.rals`) og 3D (`buildCounter`) hver plate med sin. Kalkylen legger prisartikkelen
  `ITEM.counterPlates` til linjen per plate som ikke er i lagerfargen, prisen er den samme. Veggfargene som rad er én funksjon,
  `ralSwatches` i `editor/plan/swatches.ts`, brukt av Vegg, Disker og podier og pillens `Colours`
- Tester: `foga/counter.test.ts`, `calc/counter.test.ts`, `editor/scene3d/build/counter.test.ts`; eksempel i `src/test/fixtures/10-mobler-utstyr.json`

### Disker og podier

Verktøyet for alle disker og podier (tast D), K10–K23 i [byggeregler.md](byggeregler.md). Det deler bygger, omriss, 3D
og kalkyle med 6560, som er et ferdig oppsett i det (K22).

- Modell: `PlacedObject` er `Furniture | Podium` (`kind` i `domain/types.ts`, fra filformat 12; `isPodium` er den ene sjekken, aldri om `sections` finnes). Bare `Podium` har `sections` (`CounterSection`: x og z mellom knutepunkter, mm på 250-raster, og høyden `h`). Bygget: `layoutBuild(recipe, layout)` i `foga/counter.ts` (ingen midtskinne eller hylle,
  én plate i hele høyden, høyde per del), lest via `counterBuildOf`, `sectionsLayout`, `counterLayoutOf` og
  `sectionRects` i `domain/counterShape.ts` (én boks per seksjon i `objectBoxes`)
- Pennen, ren og testet: `domain/podiums.ts` (`podiumAt`: én seksjon under pekeren, inntil vegg og standkant innen 10 cm;
  `drawPodium` og `dragSpan`: et drag fra seksjonen man trykket i; `rectSections`/`runNodes` (i `podiumSections.ts`): hele
  meter først, resten lengst unna; Shift og Fin: `grabOf` i `domain/drawAxis.ts` (hvilken kant et trykk tar), `axisSpan` (rektangelet et drag gir,
  bestillingens referanse), `startDrag`, `rebaseDrag` (Shift midt i et drag); `funcByShape` (K13: disk eller podie etter fasongen), `innerCorners`, `podiumSize`).
  Påbygg (PR 3): `podiumSides` (omrisset som rette sider), `ontoAt` (siden innen `ONTO` og plassen langs den), og
  `PodiumDraw.cell`/`onto`: det som legges til, i en ramme dreid som disken med knutepunkter på hele rasterenheter, og
  disken og siden det ligger mot. `DrawAxis.fix` holder kanten mot disken fast i `axisSpan`.
- Felles geometri for seksjonene: `domain/podiumSections.ts` (`GRID`, `SECTION_MAX`, `runNodes`, `bounds`, `covered`, `overlaps`, `meet`: knutelinjen
  der to seksjoner møtes, `groups`: delene som henger sammen, `edgeRuns`: kanter som rette løp, `lineOf`: endene til en
  linje på tvers av en akse, brukt av deler, sider, dørstreker og miniplanen; brukt av pennen, grepene og lenkene). Grep, lenker og disk-knappene får samme skygge fra `layers/LiftFilter.tsx` (`useLift`).
- Grep på valgt disk (K14): `domain/podiumGrips.ts` (`podiumGrips`: hvor grepene står; `gripPodium`: disken etter et
  drag, med `gone`, det som fjernes; `joined` slår sammen seksjoner som får plass i én). Grepet går gjennom det felles
  grepsystemet (se «Grep» under).
- Fusjon og lenker (K15): `domain/podiumLinks.ts` (`snapBeside`: en dratt disk inntil en annen; `fusePodiums`: to blir
  én; `podiumJoints`/`breakJoint`: skjøtene og å dele ved en; `podiumLinks`: ikonene for valgt disk; `inFrame`: en disks
  seksjoner i en annens ramme). Draget i `editor/plan/pointer/object.ts` (`fuse` på draget), klikket i
  `editor/plan/pointer/podiumLink.ts` (`hits.podiumLinkAt`, før grepene), ikonene i `layers/PodiumLinks.tsx`.
- Høyde (K12): `h` på penselen (`Brush` podium), valgt i hurtigvalget (`editor/plan/quick/podium.tsx`); trinnet mellom to høyder i
  `layoutBuild` (`stepOf`: 93 i den høye høyden, 94 under den lave toppen, plate `level: 'step'`); `podiumHeights` for
  pillen og linjen i tilbudet.
  Med Shift eller Fin viser pennen 250 × 250 (`podiumAt` med `fine`, `fine` fra `usePlanPointer.ts`). Pekeren: `editor/plan/pointer/podium.ts`, forhåndsvisningen
  `podiumHover`/`podiumTarget` i `editor/plan/next.ts`. Verktøyet: `Brush` `podium` og `PenTool` `podium` i `ui/editor/tools.ts`,
  docken, hurtigvalget (farger og Fyll, `paintAllCounters` i domain/paint.ts) og hintet
- Sider (K16, trinn 2): valget per del står på seksjonen (`CounterSection.sides`, nøklet `x-`/`x+`/`z-`/`z+`, en liste
  per lysåpning fra gulvet). `domain/podiumFaces.ts`: `podiumParts` (delene, knutepunkt til knutepunkt), `partsOn`/`onSide`,
  `withSideField` (ett felt på en side: lysåpningene, print, dekaler),
  `setLight`/`setPodiumLight`, `podiumLights` (de åpne strekkene og lysåpningene byggeren og omrisset leser via `sectionsLayout`),
  `prunedSides` (i `centred`: en side som blir innvendig mister valget), `turnedSides` (`inFrame`), `keptSides` (grep:
  en del som flyttes til en ny linje blir plate), `podiumHas` (tilbudslinjen). `joined` slår bare sammen like sider.
  Skyvedør (K17): `CounterLayout.lights` (`podiumLights`), to plater `level: 'door'` i `layoutBuild` (`doorLeaves`),
  `takesDoor` (ikke på 250), dørstrekene i planen `DoorMarks` i `layers/ObjectLayer.tsx`, `ITEM.counterDoor` i kalkylen.
- Høyde per seksjon (K18): `setSectionHeight` i `domain/podiums.ts`, fra skuffen og grepet øverst i risset
  (`PodiumElevation`, `onHeight`, snapper til `HEIGHTS`).
- Hyller og lysåpninger (K19, K16): `CounterSection.shelves`; `domain/podiumShelves.ts` (`withShelf`/`withoutShelf` deler
  og slår sammen lysåpningenes valg, `lowered` for K18, `shelfStop`/`movedShelf` for draget, `setPodiumShelf`,
  `movePodiumShelf`). `podiumLights` (podiumFaces) gir byggeren `open` (åpen i hele høyden) og `lights` (valget per
  lysåpning); `layoutBuild` deler platene ved hylleskinnene (`plateLevels`, `between`), legger skinnene (`shelfRails`)
  og hyllene (`boards` med `role: 'shelf'`). `ITEM.counterShelf` i kalkylen. I skuffen `PlanSelection.podiumLight`,
  `FlatToggles` i `controls.tsx`, og `lightBands` i `podiumView.ts`.
- Print og dekal (K20): `SectionSide.print`/`decals` (`PodiumDecal`); `domain/podiumDecor.ts` (`partWindows`,
  `podiumPrints` med beskjæring per vindu, `podiumDecals`, `printCounterSide` (spannet), `printCounterPlate` (kosten), `unprintCounter`, `addPodiumDecal`, `updatePodiumDecal`,
  `podiumDecorAreas` med målene som kuttes, `decalRoom`: hvor en dekal kan stå). Kalkylen i `calc/lines/decor.ts`
  (`podiumFoil`, egen artikkel 8023 `sys.foilCounter`). Vist i risset (`sideDecor` i `podiumView.ts`,
  `Handles` i `PodiumElevation`), i planen (`PrintMarks` i `layers/ObjectLayer.tsx`) og i 3D (`buildPodiumDecor` i
  `editor/scene3d/build/counter.ts`).
- Standarddisker (K22): `domain/podiumStock.ts` (`STOCK_COUNTERS`: art.nr, produkt, funksjon (`func`, undergruppen
  `disker` eller `podier`) og seksjoner per standardvare, 6560 først, så Podie 50 × 50 i fire høyder; `stockSize` gir
  utvendig mål og høyde til prisartikkelen `ITEM.counter(l, d, h)` i `cost/itemDefs.ts` (`READY`);
  `stockOf`: hvilken standarddisk seksjonene er, i hvilken som helst dreining, uten farge og dekor; `stockSections`).
  Kalkylen (`calc/lines/objects.ts`) gir en standarddisk katalogens linje og plukker den hel; `builtCounterParts`
  hopper over den; `soldAs` er varen et objekt selges som (standarddiskens art.nr, ellers produktet). Navnet i pille,
  skuff og arbeidsordre: `counterName` i `ui/grunnlag.ts`. Møbelsett: `Product.set`, `PlacedObject.set`, `placeSet`/`moveObject`/`rotateObject`/`settleObject`/`loosenObject`/`joinSet`/`removeSet` i `domain/objects.ts`, pennen i `ui/editor/furniturePen.ts`. Vegg etter funksjon (Vegg, Dør/Forheng, Takdrager, farge på varen i hånden): `ui/editor/wallPen.ts`. Docken (Bjørn 6.12.2026): Flex (`wall`, tast S), Fabric (`fabric`, tast T: Tekstilvegg og Tekstildør, hurtigvalget `editor/plan/quick/fabric.tsx`, tekstildør-pennen `{ kind: 'textileDoor' }` til `textileDoorRun`/`textileDoorAt` i `editor/plan/pointer/opening.ts`) og Profilering (`profile`, tast P: Print og Dekal). Tekstil, Print og Dekal er penner per produkt med grafikken felles: `ui/editor/profilePen.ts`, klikk i `editor/plan/pointer/decor.ts`. Tekstilpennens høyde (X14, X18): `height` på penselen, hurtigvalgene `TextileHeights` i `editor/plan/quick/parts.tsx` (`quickHeights` i `domain/textile/limits.ts`), tegnet i høyden av `withPen` i `editor/plan/pointer/textile.ts`. Hva hvert verktøy husker bak Pensel-knappene: `rememberPick` i `ui/editor/pens.ts` (en ny penn legger til én linje der). Produktbeskrivelsen per penn (motor 3, Bjørn 7.12.2026): én fil per penn i `ui/editor/products/` (`PenProduct`: verktøyet i docken, navnet i pillens hode, hintet og hvilke grep pennen viser), samlet i `PRODUCTS` (`ui/editor/products/index.ts`); `penToolOf` (`ui/editor/tools.ts`), `penName` (`ui/editor/penName.ts`), `hint` (`ui/editor/hints.ts`) og `gripWith` (`ui/editor/plan/grips.ts`) leser den. Ny penn: én fil der og én linje i `PRODUCTS`. Kortnavn: `short` på produktet, `shortName` i `catalog/lookup.ts`, kolonnen Kortnavn i produktlisten og CSV. Pennen etter funksjon: `ui/editor/podiumPen.ts` (`penFuncs` er
  undergruppene i `disk` med et produkt bygget på stedet, hvis navn er funksjonens, `does` i `catalog/groups.ts`, og
  en standardvare; `builtByShape` gir det «Fri» tegnet produktet etter fasongen; `withFunc`,
  `withHeight`, `penHeights`, `fineApplies`); varen i hånden er `Brush.stock`, Fri sin høyde `Brush.h`, og varen bak
  hver funksjon `picks[verktøy]` i `editor/useTools.ts`, satt i `pick`. Hurtigvalget (`editor/plan/quick/podium.tsx`) tegner varen med
  `editor/plan/quick/StockOutline.tsx`, og `QBtn disabled` gjør det som ikke gjelder grått. Mønsteret kan gi funksjoner på andre
  verktøy (ståbord, barkrakker). `podiumAt` setter en disk med `frontRot` fra `counters.ts`, et podie dreiet 0. I
  Utstyr (`EquipSection.tsx`) teller raden standarddiskene (`soldAs`), + setter en med `addStockAnywhere` (podiums.ts),
  og penselen legger varen bak sin funksjon og i hånden.
- Disk over fotplate (K23): `counterInserts`, `overPlate` og `setCounterInserts` (`PlacedObject.inserts`, valget i skuffen, platene fra `footPlatesOf` i `ui/grunnlag.ts`, regnet i `calc/standsOn.ts`) i `domain/counters.ts` (stolpene som ikke står på platen), platene fra
  `footPlateRect` i `calc/wallSupports.ts` og `textileFootRects` i `calc/textile/free.ts`, `CalcContext.inserts` og
  `CalcResult.inserts` (stolpene, for 3D: `buildInserts` i `editor/scene3d/build/counter.ts`), `ITEM.counterInsert` på disklinjen og
  `FogaStructure.counterInserts` (linjen under Disker i `calc/bom/engine.ts`).
- Høyde i 3D (K18): høydegrepet per seksjon (`heightGripsOf` i `editor/plan/heightGrips.ts`), draget `height` i `editor/scene3d/pointer/drag.ts`, `onUpright` i `pointer/hits.ts`. Å dra i toppen flytter disken.
  Arbeidsordren: `pages/workorder/PodiumSides.tsx` («Disker sett utenfra», `PodiumElevation` uten håndtak) og
  `pages/workorder/podiumSideList.ts` (hvilke sider som tegnes).
- Skuffen: `editor/plan/podiumDrawer/` (`PodiumDrawer.tsx`, risset `PodiumElevation.tsx`, miniplanen `PodiumMap.tsx`, og
  `podiumView.ts`: sidene rundt disken med navn, siden nærmest et klikk, siden sett utenfra, `sideOnPlan`: sidens ender
  på planen). ‹ › for side og del: `PrevNext` i `drawerParts.tsx`. Valget i
  `PlanSelection.podiumSide`/`podiumPart`; `hasDrawer` får varianten for å vite at et objekt har seksjoner.
- Katalogen: `podium('6571', 'Disk', …)` og `podium('6572', 'Podie', …)` i `catalog/defaultCatalog.ts` (`Product.podium`,
  ett per funksjon, varenumre midlertidige; `counter` er én seksjon, så plan, pille og 3D tegner den som en disk);
  `builtProduct`/`builtFunc` i `catalog/podium.ts`. Alle navn fra produktlisten: `artnrName`/`counterName` i `ui/grunnlag.ts`.
- Kalkyle: `podiumLine`/`podiumUses` i `calc/lines/objects.ts` (tidene i K9, navnet fra produktet); toppene i alle mål i
  `COUNTER_BOARDS` (`cost/itemDefs.ts`) med eksempelpriser i `cost/own-list.ts`. Delene plukkes under Disker
  (`builtCounterParts`). Eksempelskisse: `test/fixtures/13-disker-og-podier.json`

### Møbler og utstyr

- Møbler: `PlacedObject` · `domain/objects.ts` · tellevarer: `setCounted` i `domain/edit.ts`
- Kalkyle: `calc/lines/objects.ts` (møbler, tellevarer og løse linjer)
- Plan, 3D: `editor/plan/layers/ObjectLayer.tsx`, sette/dra `editor/plan/pointer/object.ts` · `editor/scene3d/build/objects.ts`

## Sikkerhetsnett for refaktorering

- **Eksempelskisser:** `src/test/fixtures/*.json`, lagrede skissefiler som dekker alle produktene over.
- **Fasit:** `src/test/fixtures.test.ts` leser skissene med `parse()` og sammenligner kalkyle, tilbudslinjer,
  plukkliste, produksjon og kappliste med lagrede snapshots. Den sjekker også at hver fil lagres tilbake uendret.
  Kalkylen, også det som er bygget (`built`), lagres som kompakt tekst uten tap (`src/test/project.ts`: én linje per
  listeelement, kart og mengder sortert).
- **Referansestander:** `src/test/examples.ts` bygger de 24 standene fra kalkyletesten 17.12.2026 (E1–E15, E1b,
  E3b–c, E5b–g) med domenefunksjonene, og `src/test/examples.test.ts` kjører dem gjennom kalkylen på eksempelprisene:
  én lesbar tekst per stand som snapshot, og en navngitt påstand for hver konklusjon (S5 motvekt E5c–g, X14 høy
  tekstil E13, X23 hel duk E14, hele kroner, ordrekost under DG, telte varer uten kost, hvem som betaler standveggene).
  En endret påstand er en regelendring som PR-en skal si fra om.
  En refaktorering skal ikke endre noen snapshot. Kjør aldri `vitest -u` i en refaktorering: et avvik er en feil til
  det er forklart.
- **Komponenttester:** `*.test.tsx` kjøres i jsdom (testprosjektet «ui» i `vite.config.ts`, oppsett i
  `src/test/setupDom.ts` med `ResizeObserver` og `matchMedia`): App (tegner, åpner og lagrer fil, banneret for lagring),
  valgpillen, skuffene, kalkylepanelet, DG-linjen og tilbudet, på referansestandene. jsdom har ingen layout, så testene
  sjekker innhold og handlinger, aldri plassering. three.js holdes utenfor (3D-bildet på tilbudet byttes med `vi.mock`);
  ren 3D-logikk testes i node.
- **Røyktest:** `scripts/smoke.mjs` serverer det bygde appen under samme sti som GitHub Pages (`scripts/lib/serve.mjs`),
  åpner hver eksempelskisse gjennom filvelgeren og viser plan, 3D, Tilbud og Arbeidsordre for hver variant. En sidefeil
  eller feil i konsollen stopper utrullingen i CI; skjermbilder av feilen lastes opp.
- **Skjermbilder:** `scripts/shots.mjs` tar bilder av plan, 3D, skuffer, Tilbud og
  Arbeidsordre for hver skisse, og sammenligner to bygg piksel for piksel. Kjøres for hånd på hver refaktorerings-PR:

  ```sh
  git worktree add ../eqs-main origin/main && (cd ../eqs-main && npm ci && npm run build)
  npm run build
  node scripts/shots.mjs shoot ../eqs-main/dist shots/main
  node scripts/shots.mjs shoot dist shots/branch
  node scripts/shots.mjs compare shots/main shots/branch shots/diff
  ```

  Første gang: `npx playwright install chromium`.
- **Pekerbevis:** `scripts/pointer-replay.mjs` spiller av de samme klikkene og dragene i planen på to bygg (vegg, dør,
  takdrager, rom, møbel, fliser, engangsteppe, tekstilpensel, motiv og dra inn fra Profilering, og trykk, hold og
  slipp eller Esc for dør, dekal og møbel med hjelpesteget `hold`) og sammenligner skissen som lagres, skuffen som
  åpnes, hva som er valgt (`data-selection` på planen), markøren, pennen i docken og hvor det siste møbelet står etter hvert steg. Kjøres for hånd når pekerhåndteringen i
  `editor/plan/pointer/` endres. Steg som skal endre skissen (`CHANGES`) og steg som ikke skal (`SAME`), sjekkes i hver kjøring:
  gjør et steg ikke lenger det navnet sier (et verktøy har fått nytt navn eller er flyttet), feiler `run`. CI kjører
  `run` på hvert push (jobben `replay`, uten å holde igjen publiseringen), så skriptet ikke kan bli stående i stykker:

  ```sh
  node scripts/pointer-replay.mjs run ../eqs-main/dist shots/ptr-main.json
  node scripts/pointer-replay.mjs run dist shots/ptr-branch.json
  node scripts/pointer-replay.mjs compare shots/ptr-main.json shots/ptr-branch.json
  ```

  Reprisen har også tastatursteg (Delete på hver type, Escape, R, angre og gjør om, verktøytastene).
- **Pekerbevis i 3D:** `scripts/scene3d-replay.mjs` gjør det samme i 3D-visningen: peker, drar fra og klikker et
  rutenett av punkter over bildet for fem skisser, og slipper motiver fra Profilering. Kjøres når `Scene3D.tsx`,
  `editor/scene3d/pointer/` eller `drop.ts` endres, med samme `run` og `compare` som over.
- **Ny eksempelskisse:** tegn den i appen, «Lagre fil», legg filen i `src/test/fixtures/` og kjør testene (nye
  snapshots skrives da). Gjør det i en egen PR, ikke sammen med en refaktorering.
- **Dokumentasjonen holder følge:** `src/test/kodekart.test.ts` feiler når dette kartet viser til en fil som ikke finnes,
  og `src/test/datedComments.test.ts` teller daterte «Bjørn»-kommentarer i koden, så tallet bare kan gå ned. Ordene i
  domenet og navneregelen står i [ordliste.md](ordliste.md), beslutningene i [beslutninger/](beslutninger/).
