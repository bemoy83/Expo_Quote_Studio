# Byggeregler

Alle byggetekniske regler appen følger, med nummer, én gang. Hver regel sier hva som gjelder, hvem som bestemte den og
når, hvor verdiene står, hvilken kode som gjør det og hvilken test som passer på det. Bakgrunn, mål og tverrsnitt står
i [foga-system.md](foga-system.md), veggbegrepene i [vegger.md](vegger.md), pris og tid i [prismodell.md](prismodell.md).
Registeret sier bare hva som er bygget. Det som er bestemt eller ønsket, men ikke bygget, står i
[ikke-bygget.md](ikke-bygget.md).

## Slik brukes registeret

- **Nummeret er regelens navn.** Bokstaven er området (V vegg, S støtte, T takdrager, D dør, R rom, X tekstil, G gulv,
  P plukk, B hvem bygger, H hylle, K disk, F fysisk volum, M magnet og kobling, N nabo). Et nummer brukes aldri om igjen: en regel som faller bort, blir stående som «utgått».
- **Én kilde per regel.** Regelen står her. Koden viser til nummeret («Byggeregel T7») i stedet for å gjenta teksten,
  og foga-system.md forklarer bakgrunnen.
- **Verdier er data.** Mål, avstander og antall står i `src/rules/rules.ts` (mål i meter) og `src/foga/recipes.ts`
  (deler og mm), aldri i regelkoden. Art.nr. står i `src/foga/parts.ts`.
- **Ny eller endret regel:** skriv den her først, legg verdiene i rules.ts eller recipes.ts, la koden vise til
  nummeret, og skriv en test som nevner nummeret. `src/test/byggeregler.test.ts` sjekker at hver regel har kode og en
  test som viser til den, at filene finnes, og at koden ikke viser til et nummer som ikke står her.

Formen er: **Nummer Navn.** Regelen. *Kilde · verdier · kode · test.*
Er en del av regelen bestemt, men ikke i koden ennå, føres den delen i [ikke-bygget.md](ikke-bygget.md) med regelnummeret,
og flyttes inn i regelen når den bygges.

## V · Systemvegg

- **V1 Modul.** En systemvegg (standvegg, innervegg, også rundt et rom) bygges i moduler på cc 1000 mellom stolpesentrene. Spennet
  er produktets, ikke profilenes (Bjørn 8.12.2026): veggen har største spenn 1000 og kortere i steg på 250 ned til 250
  (`rules.wall.span`); gjerdet, et annet produkt av de samme profilene, har sitt eget opptil 2000 (V26).
  Fysisk lengde er cc pluss én stolpe: 4000 c/c er 4040. Veggpenselen viser modulen et klikk lagrer, og et drag vokser fra
  den i hele meter (samme tegneverktøy som disk, `domain/runDraw.ts`); Shift («Fin» på iPad) bytter tegnestørrelsen til 250
  (Bjørn 14.11.2026): penselen viser 250 under pekeren, et klikk legger den og et drag vokser fra den i 250-steg, på
  hvilken som helst linje i 250-rasteret (V9); Shift trykket eller sluppet midt i
  draget låser det som er tegnet og går videre derfra. En strek over vegger som står legger bare til resten. Tøm tar en hel
  modul, også en kort. Kortere moduler finnes i samme steg som diskene (K10): 250, 500 og 750 c/c. En vegg legges i hele meter fra der den starter, og er lengden ikke
  hel, er den siste modulen kortere (1750 = 1000 + 750); står en dør utenfor hele meter, ligger den korte modulen nærmest døren (D8). Delene er de samme, kappet: skinnene c/c − 40 (210, 460, 710),
  platen c/c − 24 (226, 476, 726) og lysåpningen c/c − 40. Dør, forheng og hyller står bare i hele moduler. Tilbudet
  selger hele moduler per meter og hver kortere modul som eget produkt per stykk, priset som en hel meter (6121 for 750,
  6122 for 500, 6123 for 250; art.nr er plassholdere): jobben er den samme, og en kort plate brukes sjeldnere igjen. Kostnaden er de kappede skinnene som sin andel av de hele
  (profilen per meter) og kappingen, plassholder 2 min per skinne; platen er en størrelse i sortimentet (V5), ikke
  kappet på jobben. Plukklisten
  viser de kappede lengdene.
  *Bjørn 31.10.2026, 6.11.2026 og 14.11.2026 · `rules.wall.span`, `rules.wall.post`, `ITEM.rail`, `ITEM.plate`, `ITEM.railCut` · kode `src/domain/walls.ts`, `src/domain/grid.ts`, `src/domain/faces.ts`, `src/calc/lines/walls.ts`, `src/calc/context.ts`, `src/cost/itemDefs.ts`, `src/calc/bom/engine.ts`, `src/domain/runDraw.ts`, `src/ui/editor/plan/pointer/run.ts` · test `src/calc/bom/engine.test.ts`, `src/domain/shortModules.test.ts`, `src/calc/shortModules.test.ts`, `src/domain/runDraw.test.ts`*
- **V2 Stolpe.** Profil 94 (40 × 40) på 2490 mm i hvert stolpepunkt: ende, rett, hjørne, T og kryss. Moduler som møtes
  deler stolpe. Stolper som bare bærer takdrager er den samme stolpen.
  *Bjørn 31.10.2026 · `rules.wall.height`, `RECIPES.wall.post` · kode `src/calc/bom/engine.ts` · test `src/calc/bom/engine.test.ts`*
- **V3 Fot.** Innsats 700 og settskrue M10 × 65 i stolpens midtrør, 50 mm fra gulvet og justerbar. Systemhøyde fra
  gulv 2490 + 50 = 2540.
  *Bjørn 31.10.2026; også 6.11.2026 · `rules.wall.feet`, `RECIPES.wall.feet` · kode `src/calc/bom/engine.ts` · test `src/calc/bom/engine.test.ts`*
- **V4 Skinner.** Toppskinne 92 og bunnskinne 91 mellom stolpene, 1000 − 40 = 960 mm, med én 600 i hver ende.
  *Bjørn 31.10.2026 · `RECIPES.wall.topRail`, `bottomRail`, `railCoupling` · kode `src/calc/bom/engine.ts` · test `src/calc/bom/engine.test.ts`*
- **V5 Veggplate.** Ikke Foga: lakkert HDF 3 mm, bestilt 976 × 2440 per RAL, én per modul. Lysåpningen er 960 × 2420
  (2490 − 40 − 30); platen står 8 mm inn i hver stolpe og 10 mm inn i skinnene. Én plate har samme farge på begge sider.
  Bredden er lysåpningen mellom stolpene pluss 16, som en plate vi kapper (V24): 976 ved cc 1000, like mye smalere i en
  kortere modul. En plate er en del med to mål og ingen vei opp (Bjørn 8.12.2026): lav vegg cc 1000 på 2040 og et gjerde
  cc 2000 på 1040 bruker samme plate, dreid.
  Sortimentet (Bjørn 8.12.2026) er alle plater produktene bygger etter trinnene, lest av produktene og ikke ført for
  hånd: på tvers hver modulbredde cc 250–1000 (226, 476, 726, 976), opp hvert felt veggens seksjoner bygger (hel, lav,
  hevet, overstykket over dør og forheng), gjerdets spenn opptil cc 2000 (1226, 1476, 1726, 1976) over feltene det står
  på (V26), og det disken bygger i hver høyde med hvert hyllesett, skyvedørenes blader
  med (utenfor byggetrinnene, men faste størrelser som ikke kappes hver gang). Platene i sortimentet kappes aldri på
  jobben. En plate utenfor sortimentet (av trinnene, eller begge sider over 976) er lov i byggesystemet, bestilles i
  mål og står som «utenfor sortimentet» i plukklisten.
  Pris: hver størrelse i sortimentet har sin pris i kostgrunnlaget. Alle plater deles av en innkjøpt 976 × 2440, og
  hele platen utnyttes, så en plate koster sin andel av den etter areal, uten svinn, og håndteringen (plukk, vask,
  transport) følger arealet (plassholder). En plate utenfor sortimentet prises per m² med et tillegg per plate.
  *Bjørn 31.10.2026, 8.12.2026; også 6.11.2026 · `RECIPES.wall.plate`, `rules.wall.plate`, `ITEM.plate`, `plateSpecialM2`, `plateSpecial` · kode `src/domain/plateRange.ts`, `src/calc/bom/engine.ts`, `src/calc/plates.ts`, `src/cost/itemDefs.ts` · test `src/domain/plateRange.test.ts`, `src/calc/bom/engine.test.ts`, `src/calc/plates.test.ts`*
- **V6 Standvegg er låst.** Veggene standtypen gir er standvegger: de kan ikke viskes, flyttes eller få dør. En vegg er
  standvegg fordi den kommer fra standtypen, aldri fordi den står i kanten.
  *Bjørn 31.10.2026 · kode `src/domain/walls.ts` · test `src/domain/standWalls.test.ts`*
- **V7 Innervegg.** Tegnes hvor som helst på standen, også ut mot kanten, men blir aldri standvegg. Flyttes i hele
  meter, med Shift eller «Fin» i 250 (V9, Bjørn 15.11.2026), ikke inn på en standvegg. Frittstående flyttes i begge retninger. Koblet til andre vegger flyttes den med dem som én gruppe (M2), og er gruppen koblet til en standvegg, bare til siden (M3).
  *Bjørn 31.10.2026, 1.11.2026 og 15.11.2026 · kode `src/domain/edit.ts`, `src/ui/editor/drag.ts` · test `src/domain/standWalls.test.ts`, `src/ui/editor/drag.test.ts`*
- **V9 Vegglinje.** En systemvegg eller tekstilvegg kan stå på hvilken som helst linje i 250-rasteret, ikke bare på
  metrelinjene. Uten Shift tegner penselen i hele meter på metrelinjene; med Shift eller «Fin» viser den 250 på den
  250-linjen som er nærmest pekeren, og draget svinger på 250-noder. Tekstilpennen med Fin viser og tegner i 500 og med
  Fri i 10 mm fra 250-noden nærmest trykket (X9). Modulene legges i hele meter fra start og resten
  sist (V1). Rom står også i 250-rasteret (R5, R7).
  *Bjørn 14.11.2026; også 28.11.2026 · kode `src/domain/grid.ts`, `src/domain/runDraw.ts` · test `src/domain/runDraw.test.ts`*
- **V10 Møte mellom stolper.** Treffer en vegg en annen vegg der den andre ikke har stolpe (en ende mot den, eller to
  vegger som krysser), deles modulen den treffer i to korte moduler med felles stolpe; resten av veggen beholder sine
  hele moduler (0–1, 1–2, 2–2,5, 2,5–3). Veggen som treffer, er da holdt der og står ikke fritt. Delingen avledes av
  hvor veggene står og lagres ikke: flyttes veggen, er modulen hel igjen. En modul med dør deles ikke. De to delene
  beholder fargen modulen hadde, og er hver sin flate for farge. Veggrisset (også arbeidsordrens veggriss med hyller) viser delene som egne plater med stolpen
  mellom og c/c-kjeden gjennom den, og penselen farger én del om gangen. Tøm tar hele modulen delene ble kappet av; langs
  en vegg utenfor metrelinjene går Tøm-streken på veggens linje i 250. En delt plate tar ikke print, og delene har ikke
  egne felt for hyller og dekal.
  *Bjørn 14.11.2026 · kode `src/domain/walls.ts`, `src/ui/editor/plan/wallDrawer/WallElevation.tsx`, `src/ui/pages/workorder/ShelfElevation.tsx`, `src/ui/editor/plan/pointer/stroke.ts` · test `src/domain/wallMeet.test.ts`, `src/domain/snapGrid.test.ts`*
- **V11 Delt standvegg.** Deles en standvegg arrangøren betaler (V10), beholder og fakturerer arrangøren den hele modulen
  den var, med sine stolper. Utstilleren betaler delingen: de korte modulene (V1) og stolpen mellom dem. Delene er
  utstillerens egne plater, så de er ikke platebytte.
  *Bjørn 14.11.2026 · kode `src/calc/context.ts`, `src/calc/lines/walls.ts` · test `src/domain/wallMeet.test.ts`*
- **V12 Mål utenfor hele meter.** En vegg utenfor metrelinjene (V9) får mål på arbeidsordrens plan, så montøren kan
  måle den ut: veggens linje én gang (ved en fri ende) og hver ende som ikke står på hel meter, hver fra nærmeste vegg
  eller standkant på tvers av målet. Mål som er hele meter vises ikke; montøren leser dem av rutenettet.
  Slått av foreløpig (Bjørn 14.11.2026): koden ligger klar, men arbeidsordren viser ikke målene (`wallMeasures`).
  *Bjørn 14.11.2026 · kode `src/domain/wallOffsets.ts`, `src/ui/editor/plan/layers/DimLayer.tsx` · test `src/domain/wallOffsets.test.ts`*
- **V13 Endegrep på innervegg.** En valgt innervegg har et grep på hver fri ende (en ende ingen annen vegg eller
  tekstilvegg står mot), i Velg og med Vegg-pennen. Grepet flytter enden langs veggen i hele meter, 250 med Shift eller
  Fin; den andre enden står. Veggen kan gå inntil en annen vegg, ikke langs eller gjennom den, ikke utenfor standen og
  ikke kortere enn 250. En dør, folie, hylle eller tekstil som da ville falt utenfor eller havnet i en annen modul,
  stopper grepet (det stopper ved siste steg som går). Standvegger har ingen endegrep; en vegg rundt et rom er en
  innervegg som andre (R1).
  *Bjørn 14.11.2026 og 15.11.2026 · kode `src/domain/wallEnds.ts`, `src/ui/editor/plan/grips.ts` · test `src/domain/wallEnds.test.ts`*
- **V14 Standareal i halve meter.** Standen er hele og halve meter på hver led, 1–40 m i steg på 0,5 i standbrikken.
  Metergitteret starter i hjørnet bak til venstre, så halvmeteren ligger mot høyre og mot fronten (gangen), og standveggene
  legges i hele meter fra hjørnet med halvmeteren sist (V1). En standvegg selges per løpemeter også med halvmeteren: 3,5 m
  standvegg er 3,5 lm, også til arrangøren. Innervegger selger korte moduler per stykk som før (V1), og en
  standvegg delt av en annen vegg følger V11. Penslene slutter i standkanten: i halvmeteren viser vegg-, tekstil- og
  takdragerpenselen en 500 ut til kanten, og et klikk legger den; et drag i hele meter tar halvmeteren som siste steg når
  pekeren er forbi midten av den. Tøm gjør det samme. Standkanten er en metrelinje, så en vegg dit får ikke mål (V12).
  Takdragerreglene gjelder som før: langs en åpen side hele meter og halvmeteren sist (T2, T18), en tverrdrager fra en
  skjøt likedan, støttedrageren 3 m fra hjørnet (T7) og fotplater når veggene står fritt (S2).
  *Bjørn 15.11.2026 · kode `src/ui/editor/panel/StandSettings.tsx`, `src/domain/grid.ts`, `src/calc/lines/walls.ts`, `src/ui/editor/plan/PlanView.tsx`, `src/domain/runDraw.ts`, `src/domain/snapGrid.ts`, `src/ui/editor/plan/pointer/stroke.ts`, `src/domain/wallOffsets.ts`, `src/domain/innerBeams.ts` · test `src/calc/halfMetreStand.test.ts`, `src/domain/halfMetreStand.test.ts`, `src/calc/halfMetreBeams.test.ts`*

- **V15 Plateregelen: farge og print på plater.** Én regel for alle plater av Foga-profiler og veggplater, hva produktet
  enn er (felles plateregel, Bjørn 18.11.2026). Produktet (6120, 6130, 6560, 6570) er en kombinasjon av plater og
  profiler og bærer prisen; platen bærer fargen og printen. En plate er et felt i en vegg (også en del av en delt modul,
  V10), en dørs overstykke og dørblad (hver for seg) og en disks lysåpning (skyvedøren der er én flate, K6);
  `domain/plates.ts` lister dem alle.
  - *Siste strøk vinner* på det du peker på: en farge med kosten, på en valgt plate, med veggpennen i planen eller på et
    dørblad tar printen av den platen på siden du ser. Fargen gjelder begge sider av platen. Dekaler blir: de dekker
    ikke hele platen.
  - *Print skjuler fargen:* en plate printet på alle sider som kan ha dekor (en standvegg innsiden, en disk utsiden) har
    ingen egen farge, og er hele veggen eller disken printet, får den sin grunnfarge igjen. En plate betales aldri både
    som farge og som print, og et platebytte regnes aldri for en farge ingen ser.
  - *Kosten* legger hele motivet på platen den treffer, beskåret, aldri strukket ut av form. *Spannet* legger ett bilde
    over alle platene på siden som vises, og hver plate viser sin del; kosten på en plate i bildet gir den hele motivet.
    På en dør gjelder det overstykket og bladet hver for seg, og spannet ett bilde over begge.
  - *Samme motiv igjen gjør ingenting*, med spann, kost, Print-pennen og motivtrykk på en valgt plate.
  - Spann og kost virker likt i alle skuffer: veggskuffen og diskskuffen sier bare hva platen er (`strokeAt`).
  - *Fjern farge og print* (viskelæret i fargeseksjonen, Bjørn 19.11.2026) virker likt i alle skuffer og på alle
    byggesystem (`clearSurface`): det som er valgt mister sin egen farge og printen på siden du ser, og får fargen til
    det det er en del av. Et felt får veggens farge, hele veggen (rommet) og dørbladet standens, overstykket veggens, og
    en diskplate eller hele siden diskens. Dekaler, hyller og tekstilrammer blir: de fjernes én og én. Viskelæret er grått
    når det ikke er noe å ta av. Søppelbøtta øverst i skuffen fjerner bare tingen selv (vegg, dør, disk, dekal, hylle).
  Tekstilveggene husker motivet når duken blir Hvit eller Kundens, så det kommer tilbake med Trykk. Det som er eget for
  disken står i K6 og K20.
  *Bjørn 3.11.2026, 18.11.2026 og 19.11.2026; også 2.11.2026, 11.11.2026 og 13.11.2026 · kode `src/domain/paint.ts`, `src/domain/print.ts`, `src/domain/podiumDecor.ts`, `src/ui/editor/plan/paintTools.ts`, `src/domain/plates.ts`, `src/domain/textile/free.ts` · test `src/domain/paint.test.ts`, `src/domain/print.test.ts`, `src/domain/podiumDecor.test.ts`, `src/ui/editor/plan/paintTools.test.ts`, `src/domain/plates.test.ts`, `src/domain/textile/free.test.ts`*
- **V16 Print er et valg.** Et strøk over mange plater lar print stå: malerspannet i skuffen farger resten av siden og
  hopper alltid over plater og dørflater med print, på vegg og disk, så de øvrige kan få ny farge uten å legge printen på
  igjen. Fyll på hele standen (Vegg-pillens spann og standfargen i panelet, som er det samme) gjør likedan, og toasten
  sier «N felt med print står som før» med valget «Farg også dem». Valget står over tegningen som en toast, aldri i
  skuffen eller panelet, så ingen innstilling skyves ut av syne.
  *Bjørn 18.11.2026 · kode `src/domain/paint.ts`, `src/ui/editor/fillKeeping.ts` · test `src/domain/paint.test.ts`*
- **V17 Fargen følger platen.** En plates egen farge hører til platen, ikke til stedet i planen. Flyttes veggen hel,
  også langs linjen sin, går fargene med; strekkes eller kuttes den, står hver plate med sin farge der den står; blir
  veggen delt i to eller til en romside, beholder platen fargen der den står. Dørbladets farge følger døren. Fjernes
  platen eller døren, går fargen også, så en vegg tegnet der senere får sin egen farge. På disken følger farge og print
  lysåpningen når en hylle settes inn eller tas ut (K19).
  *Bjørn 18.11.2026 (felles plateregel, trinn B1); også 11.11.2026 og 11.12.2026 · kode `src/domain/plateDecor.ts` · test `src/domain/plateDecor.test.ts`, `src/domain/plates.test.ts`*
- **V18 Hevet vegg.** En systemvegg heves ved å bygge opp fra veggen som står: en 94 i lagerlengde skjøtes oppå hver
  stolpe med 609 inni som avstiving, den gamle toppskinnen 92 blir mellomskinne, og en ny toppskinne 292 (80 høy, CC − 40
  lang med 2 × 600 i hver ende, som en takdrager) lukker det øvre feltet; en heving på 2490 bygges som en hel vegg
  oppå (V25). Veggen under er uendret, også dører, forheng og
  overstykker. Høyden velges per vegg i veggskuffen («Høyde»); en hevet bakvegg hever ikke et rom. Et roms side er en vegg
  som alle andre og heves på samme måte (Bjørn 28.11.2026: «en vegg er en vegg»): høyden står på veggen, og følger den
  når rommet flyttes (R4). Motoren regner høyden per modul (`BuiltModule.raise`). Stolpeskjøten
  plukkes som ferdig enhet (94 med 609). Veggrisset og 3D viser det øvre feltet, 292 og stolpeskjøtene, med
  høydekjeden 2540 + stykket. Arbeidsordren sier hvor mange meter som er hevet og tegner veggriss av hver hevet vegg.
  *Bjørn 27.11.2026; også 28.11.2026 · `rules.wall.raise`, `RECIPES.wall.raise` · kode `src/domain/raise.ts`, `src/domain/walls.ts`, `src/calc/bom/fromVariant.ts`, `src/calc/bom/engine.ts`, `src/ui/editor/plan/elevation.tsx`, `src/ui/editor/scene3d/build/walls.ts`, `src/ui/editor/scene3d/build/frame.ts`, `src/ui/names.ts` · test `src/domain/raise.test.ts`, `src/calc/raisedWall.test.ts`, `src/ui/names.test.ts`*
- **V19 Høyder.** Toppen er 2540 pluss lagerlengden på stykket som skjøtes på: 540 → 3080, 1040 → 3580, 1540 → 4080,
  2040 → 4580 og 2490 → 5030 (salgstrinnene 3–5 m). Lengdene ligger som data. Lagerlengdene
  går i CC 250 (290, 540, 790 …), så flere kan legges til uten kode. Høyden velges i veggskuffen, eller med
  høydegrepet på toppen av veggen når hele veggen er valgt, i veggrisset og i 3D (det samme grepet som tekstilvegg og
  disker, X14): det går til nærmeste av 2540 og disse høydene, og høyden står ved grepet mens det dras. Fin og Fri
  endrer ingenting her.
  *Bjørn 27.11.2026, grepet 29.11.2026; også 7.12.2026 · `rules.wall.raise.lengths`, `raiseTop` · kode `src/rules/rules.ts`, `src/domain/raise.ts`, `src/ui/editor/plan/heightGrips.ts` · test `src/calc/raisedWall.test.ts`, `src/ui/editor/plan/heightGrips.test.ts`*
- **V20 Øvre felt.** Lysåpningen mellom mellomskinnen og 292 er stykket − 80 (CC − 40, som i bredden), og platen er
  8 mm inn i hver skinne, som en plate vi kapper selv (V24): 976 × (stykket − 64), smalere i en kort modul (V1). Med
  dagens mål: 540 gir 976 × 476 og 2040 gir 976 × 1976. En heving på 2490 er en hel vegg oppå (V25). Platene i CC 250-størrelser er lagervarer og kostes som sin andel av en hel
  plate etter flaten, uten kapp. Det tar ikke hyller: H4 setter øverste hylle til 2400, under mellomskinnen.
  Det øvre feltet er en flate for seg, med egen adresse i dekorregisteret (`vegg@a-b/upper`, V15, V17), og velges i
  veggrisset over mellomskinnen, også over en dør. Uten egen farge har det veggens, også når feltet under har sin egen.
  Kosten og paletten farger eller printer det alene (siste strøk vinner, som på platen: farge på platen tar ikke
  printen av det øvre feltet, og omvendt). Malerspannet og Fyll tar det med veggen, og malerspannet med print legger ett
  bilde over hele høyden, der mellomskinnen skjuler sin stripe som stolpene gjør. Et motiv sluppet over mellomskinnen
  (i veggrisset eller i 3D) blir dekal på det øvre feltet der det slippes, også over en dør og over en tekstilramme; «+ Dekal»
  med et øvre felt valgt legger den midt i feltet. En dekal blir i sitt bånd og krysser aldri mellomskinnen. Endres høyden, beholdes farge og print (printen tilpasses feltet), og en dekal som ikke lenger
  får plass går. Senkes veggen til 2540, går dekoren på de øvre feltene (angre tar den tilbake). En farget øvre plate
  koster det samme i alle RAL, er alltid utstillerens og har ikke platebytte, unntatt mot en nabo: en plate er farget på
  begge sider, så vender det øvre feltet mot en nabo (N1) i en annen farge enn arrangørens, står en plate i arrangørens
  farge rygg i rygg med den, mot naboen. I praksis er det et platebytte: arrangørens plate blir stående mot naboen, og
  bare kundens side byttes. Kalkylen tar med den andre platen og ett platebytte per felt, og plukklisten har platen
  «mot nabo» (Bjørn 28.11.2026). Print på øvre felt prises etter flaten (lysmålet), og printfila har det øvre feltets mål.
  *Bjørn 27.11.2026 og 28.11.2026 · `RECIPES.wall.raise.topRail`, `raisePlate`, `ITEM.plateSwap`, `Foil.upper` · kode `src/foga/plates.ts`, `src/cost/itemDefs.ts`, `src/domain/plateDecor.ts`, `src/domain/print.ts`, `src/domain/neighbour.ts`, `src/calc/lines/walls.ts` · test `src/calc/raisedWall.test.ts`, `src/domain/upperFelt.test.ts`, `src/domain/neighbour.test.ts`*
- **V21 Trinn.** Der høyden skifter, står den høye delens stolpe skjøtt i stolpen under som ellers: en stolpe mellom to
  høyder får stykket til den høyeste, og det trengs ikke noe ekstra. Ett felt kan få sin egen høyde (Bjørn 7.12.2026):
  veggen deles da i vegger på linje rundt feltet som deler stolpene, og feltet går sammen med en vegg ved siden av som
  har samme høyde og farge, så felt i samme høyde er én vegg.
  *Bjørn 27.11.2026 og 7.12.2026 · kode `src/domain/walls.ts` (`wallPosts`) · test `src/calc/raisedWall.test.ts`*
- **V22 Forhøyning i tilbudet.** Egen linje per høyde, per løpemeter hevet vegg (6124, plassholder), priset av motoren
  av det som bygges: stolpeskjøtene (en stolpe mellom to høyder med den høyeste), toppskinne 292 og platen per øvre
  felt, montering per felt og kapp av skinne i en kort modul. Linjen er alltid utstillerens, også over arrangørens
  standvegg, og vår montør bygger den. Arrangørens egen vegglinje er uendret.
  *Bjørn 27.11.2026 · `ITEM.raisePost`, `ITEM.raiseModule` · kode `src/calc/lines/walls.ts`, `src/catalog/defaultCatalog.ts` · test `src/calc/raisedWall.test.ts`*
- **V23 Lav vegg.** En systemvegg kan stå lavere enn 2540: på en kortere stolpe 94 i de samme lagerlengdene som en
  heving (540, 1040, 1540 og 2040), på justeringsfot, så toppen blir 590, 1090, 1590 eller 2090. Høyden velges i
  veggpennen (590–2540 i pillen), per vegg i veggskuffen («Høyde», under standarden) og med høydegrepet, og per felt
  («Feltets høyde»): da deles veggen i vegger i linje rundt feltet som deler stolpe (et trinn, V21), og et felt ved siden
  av med samme høyde og farge blir én vegg med det. Den har 92 både nede og oppe, og platen er diskens:
  lysåpningen (stolpen − 80) pluss 16 (V24), altså 476, 976, 1476 og 1976. En stolpe den deler med en høyere
  vegg er den høyere veggens. Lav vegg er et tillegg, aldri en standvegg, og er alltid utstillerens: egen linje per
  høyde, per løpemeter (6126, plassholder), priset av motoren av stolpene, skinnene, platene og monteringen. Grensene
  under er produktenes, ikke profilenes (Bjørn 8.12.2026): en 292 eller 94 kan monteres hvor som helst i hvilken høyde som
  helst, men takdrageren ligger på toppen av en hel stolpe og døren trenger en hel modul under overstykket. Ingen dør
  eller forheng i lav vegg; en vegg med dør eller forheng senkes ikke. Print og dekal ligger i den lave veggens egen
  lysåpning (stolpen − 80), og printfila har dens mål. Hyller står under veggens egen topp, like langt under som 2400 er
  under 2540 (950 i 1090); en vegg med en hylle over det senkes ikke, og hjørnehylle på lav vegg er ikke bygget. En
  tekstilramme på lav vegg følger veggens høyde, også når veggen heves eller senkes. En takdrager står bare på hel stolpe:
  lav vegg holder ingen og løfter ingen, og der en takdrager står på en stolpe til lav vegg blir stolpen hel. En
  takdrager som ender over stolpen men henger i krok på en drager over veggen (T15), lar stolpen være lav (Bjørn 8.12.2026). En
  takdrager som går over en lav vegg (som rammen langs en åpen side mot gangen) holder den ikke: lav vegg får fotplater
  etter S2–S4 som en fri vegg, og teller aldri som en side i fire låste sider (S6).
  *Bjørn 7.12.2026 · kode `src/foga/section.ts` (`wallSection`), `src/domain/walls.ts` (`wallPosts`, `beamWalls`), `src/domain/raise.ts` (`setFeltTop`), `src/domain/shelves/model.ts` (`shelfTop`), `src/domain/textile/inFrame.ts` (`lowFrameHeight`), `src/calc/lines/walls.ts` (`lowLines`) · test `src/calc/lowWall.test.ts`, `src/calc/fence.test.ts`, `src/foga/section.test.ts`*
- **V25 Hevet vegg til 5030.** Standard vegg har 91 i bunn (30) og 92 på toppen (40), så skinnene tar 70 og ikke 80.
  En 94 på 2490 skjøtt oppå gir derfor ikke plass til 292 (80) over en hel plate. Den hevede seksjonen bygges som en
  vanlig vegg på gulvet: toppskinnen 92 på veggen under blir der den er, en ny 91 over skjøten, 92 på toppen i stedet
  for 292, og en hel standardplate 2440 uten kapp i lysåpningen 2420. Skjøten med 609, koblingene 600 og wire over 3080
  er som ved andre hevinger. Hevingene 540–2040 har fortsatt 292 på toppen og plate kappet etter V24.
  *Bjørn 7.12.2026 · `raiseRails` · kode `src/foga/section.ts`, `src/calc/bom/engine.ts`, `src/calc/lines/walls.ts` · test `src/foga/section.test.ts`, `src/calc/raisedWall.test.ts`*
- **V24 Plater vi kapper selv.** Platehøyden i en standard vegg kommer av standard HDF- og MDF-plater på 2440, som går
  akkurat i lysåpningen 2420 (10 inn i hver skinne) og gir færre kapp fra leverandøren. En plate vi kapper ned selv til
  byggesystemet får litt slingringsmonn: lysåpningen + 16 (8 inn i hver kanal), selv om kanalene i teorien tar 20. Det
  gjelder øvre felt (V20), overstykket (D2), lav vegg (V23) og disken (K11).
  *Bjørn 7.12.2026 · `cutInto` · kode `src/foga/section.ts`, `src/foga/plates.ts` · test `src/foga/section.test.ts`, `src/calc/bom/engine.test.ts`*
- **V26 Gjerde.** Samme bygg som lav vegg (V23): stolpe 94 på justeringsfot, 92 nede og oppe, platen lysåpningen + 16 og
  én plate per spenn. Spennet er produktets (V1): helt opptil cc 2000 og kortere i steg på 250 ned til 250
  (`rules.fence.span`); gjerdet legges i hele 2000-spenn med resten sist, skinnen i et helt spenn er 1960. Høyden følger
  platen: gjerdet står på de lave stolpene der feltplaten over et helt 2000-spenn fortsatt har én side på høyst 976, altså
  540 og 1040 (topp 590 og 1090), og tegnes på 1040; høydevalget er skjult foreløpig (Bjørn 8.12.2026). Gjerdet har egen
  knapp «Gjerde» under Flex, lagres som en vegg med produkt (`Wall.product`), og får veggens grep, skjøter og delte
  stolper. Det slås aldri sammen med en vegg i linje, står aldri som standvegg (tegnet på en standside blir det
  standveggen igjen), og tar ingen dør, forheng eller takdrager (som lav vegg), og ingen hylle eller tekstilramme
  (spennet er lengre enn hyllebordet); print og dekal ligger i feltet som på lav vegg. Det er alltid
  utstillerens: egen linje per løpemeter (6127, plassholder, priset av motoren), og en stolpe det deler med en lav vegg
  er gjerdets. Fotplater etter S2–S4, med unntaket i S3 for to hele 2000-spenn. Et gjerde flytter aldri en takdragers
  stolpe (Bjørn 8.12.2026): står en stolpe i gjerdets linje (rammen mot gangen har egne stolper), møter et spenn den.
  Hele spenn legges fram til stolpen med resten sist, ved siden av den, og videre hele spenn fra den, som en vegg av seg
  selv på hver side. Stolpen er takdragerens hele stolpe; gjerdet legges om hver gang skissen endres (`Wall.posts`).
  *Bjørn 8.12.2026 · `rules.fence` · kode `src/domain/wallProducts.ts`, `src/domain/grid.ts` (`moduleSpans`), `src/domain/fencePosts.ts` (`fitFencePosts`), `src/calc/lines/walls.ts` (`lowLines`), `src/domain/fittings.ts`, `src/domain/textile/inFrame.ts`, `src/ui/editor/plan/quick/wall.tsx` · test `src/calc/fence.test.ts`, `src/domain/plateRange.test.ts`*
## S · Støtte for systemvegg

- **S1 Rammen holder.** Med takdrager på står standveggene i takdragerrammen og får ingen fotplater.
  *Bjørn 1.11.2026 · kode `src/calc/wallSupports.ts` · test `src/calc/wallSupports.test.ts`*
- **S2 Fotplate.** En systemvegg som står fritt (takdragerne valgt bort, eller en innervegg rammen ikke
  holder) får fotplate 750 (500 × 80 × 5) med stolpefeste 795 under stolper, midt under veggen og på tvers av den.
  Platen stikker inn til naboen og ut i gangen; det er godtatt.
  *Bjørn 1.11.2026; også 6.11.2026 · `RECIPES.wall.support` · kode `src/calc/wallSupports.ts` · test `src/calc/wallSupports.test.ts`*
- **S3 Avstand.** Per rett strekning: en plate i hver fri ende, maks 3 m mellom to støtter, og en endeplate trekkes inn
  hele stolper (maks 1 m) bare så langt avstanden krever. Minst 2 gjelder bare en rett vegg fri i begge ender, fra 1 m.
  3 m: endene. 4 m: den ene 1 m inn. 5 m: begge 1 m inn. 6 m: tre. Avstandene regnes i meter langs veggen, så en kort
  modul (V1, V10, D8) teller med sin lengde, og en vegg delt i korte moduler er fortsatt én strekning (Bjørn 15.11.2026).
  3 m er hovedregelen. Den brytes bare der den ikke kan følges: to hele spenn på 2000 med én stolpe mellom (gjerde, V26)
  kan stå 4 m mellom platene (Bjørn 8.12.2026, `pair`); ellers gjelder 3 m, også i et gjerde med kortere spenn.
  *Bjørn 1.11.2026 · `RECIPES.wall.support.rule` · kode `src/foga/supports.ts`, `src/calc/wallSupports.ts` · test `src/calc/wallSupports.test.ts`*
- **S4 Ut fra hjørne.** Ut fra et hjørne eller en T står veggen av seg selv opptil 1 m (1 × 1 trenger ingen plate). Over
  1 m får den én plate, deretter gjelder S3.
  *Bjørn 3.11.2026 · kode `src/foga/supports.ts` · test `src/calc/wallSupports.test.ts`*
- **S5 Hva som holder.** Et hjørne, en T eller et kryss med en annen systemvegg (et rom holder veggene det står
  inntil), og en stolpe under en takdrager. En takdrager over en lav vegg holder ikke dens stolper (V23).
  Et hjørne eller en T holder bare når den hindrer veggen i å tippe begge veier, like godt som fotplaten den står i
  stedet for (Bjørn 17.12.2026: det handler om tyngdepunkt). Fotplaten stikker 250 mm ut på hver side av senter (halve
  750 på tvers), og veggen den bærer tipper om den kanten. Hver vegg som går ut fra stolpen (et ben) er en fot mot sin
  side når den er minst like lang som det. Mot den andre siden holder bare benenes vekt igjen: summen over modulene av
  høyde × lengde × avstand fra stolpen må være minst den holdte veggens høyde × 1,5 m × 0,25 m. 1,5 m er den delen av
  veggen én støtte ved enden bærer (halve 3 m i S3), og aldri mer enn veggen rekker ut fra stolpen. Vekten regnes som
  høyde × lengde, lik for systemvegg, lav vegg og gjerde (et gjerde er en systemvegg i praksis). Et ben som er holdt i
  den andre enden (hjørne, T, takdrager) holder begge veier. Mot en 2540-vegg holder et ben på 1 m i standardhøyde,
  1 m lav vegg 2040 og 1,5 m lav vegg 1090; ben på 250 og 500 holder ikke, et kryss holder alltid. Vaierne (S9)
  regner fortsatt hvert hjørne og hver T som støtte (Bjørn 16.12.2026).
  *Bjørn 1.11.2026, 17.12.2026 · kode `src/calc/wallSupports.ts` · test `src/calc/wallSupports.test.ts`, `src/test/examples.test.ts`*
- **S6 Fire låste sider.** Med takdrager på får en strekning som er holdt i begge ender, og der endene henger sammen
  rundt en annen vei med vegger og takdragere (en lukket firkant), ingen plater. Det gjelder også vegger og dragere
  utenfor hele meter (V9, T15): en drager henger sammen med hver stolpe og dragerende som ligger på den, og en drager
  på krok på veggen mellom stolpene (T15) er et hjørne i firkanten.
  *Bjørn 3.11.2026 · kode `src/calc/wallSupports.ts` · test `src/calc/beams/supportBeams.test.ts`*
- **S7 Uten takdrager.** Er takdragerne valgt bort, gjelder S3 også mellom to hjørner: en bakvegg på 6 m får én plate
  midt på.
  *Bjørn 1.11.2026 · kode `src/calc/wallSupports.ts` · test `src/calc/wallSupports.test.ts`*
- **S8 Stolpe på plate.** En stolpe over en fotplate plukkes uten justeringsfot («Stolpe 94 uten fot»), en kortere
  stolpe til lav vegg eller gjerde også («Stolpe 94, 1040 mm, uten fot»). Står platen
  under arrangørens stolpe, skrus foten ut på stedet.
  *Bjørn 1.11.2026 · kode `src/calc/bom/engine.ts` · test `src/calc/wallSupports.test.ts`*
- **S9 Vaier på hevet vegg.** Hver støtte holder veggen sideveis opp til en høyde: en fotplate veggens egen høyde
  (2540), et hjørne eller en T den laveste av de to veggene, en takdrager på tvers toppen av veggen, en vaier hele
  høyden. En rett vegg alene har ingen sideveis støtte. En takdrager som går videre i veggens linje fra enden holder som
  på tvers; en drager langs oppå veggen legges ikke (dragerne stopper ved veggene). Derfor: en hevet vegg (V18) opp til
  3080 mm (`wall.raise.wireAbove`, en vegg til 3040 eller 3080 teller som 3 m) får ingen vaier der veggen er holdt i
  toppen uten fotplater (S1, S4, S5, S6): en romside i T mot standveggen, eller bakveggen på en radstand, som holdes av
  hjørnene mot sideveggene, mens dragerne holder sideveggene. En rett strekning som står på fotplater (S2, S3), får vaier
  på den hevede delen uansett høyde, i stedet for platene. Over 3080 får alle hevede vegger vaier (Bjørn 27.11.2026,
  28.11.2026). Vaierne står der fotplateregelen uten takdrager (S3, S4, S7) setter en fotplate, på den hevede veggens
  stolper: takdrageren rekker ikke over 3080, men hvert hjørne og hver T med en annen vegg er støtte, hevet eller ikke
  (Bjørn 16.12.2026, som for tekstil, X14: det er koblingen som holder, ikke høyden). En stolpe med vaier får ingen fotplate.
  Hver vaier er en V fra veggtoppen til to punkter i taket, én på hver side. Tilbudet har én linje 4300 Vaieroppheng
  (1570 kr per stk, «Støttevaier for vegg»), alltid utstillerens. På oppriss er vaieren en sirkel med kryss over
  stolpen (hanefotens samlepunkt), i plan en sirkel med kryss på stolpen, i 3D en V. Arbeidsordren tegner veggriss av
  hver hevet vegg med vaierpunktene, og planen der viser dem (Bjørn 27.11.2026).
  *Bjørn 27.11.2026 og 16.12.2026 · kode `src/calc/wallWires.ts`, `src/calc/context.ts`, `src/calc/lines/feet.ts`, `src/catalog/defaultCatalog.ts`, `src/ui/editor/plan/elevation.tsx`, `src/ui/editor/plan/raiseDrawing.ts`, `src/ui/editor/plan/layers/BeamLayer.tsx`, `src/ui/pages/workorder/WorkOrderPage.tsx`, `src/ui/editor/scene3d/build/frame.ts` · test `src/calc/wallWires.test.ts`*
- **S10 Feste for vaier.** Vaieren festes i en øyebolt M5 med 503 (876 503 95) i toppskinnen 292. Plukklisten har
  «Vaieroppheng, V til taket» og «Øyebolt M5 med 503» per vaier (øyebolten er plassholder til artikkelen er kjent).
  Kalkylen har V-en og øyebolten som egne innkjøp, 503 som Foga-del, og tid for å henge opp og ta ned.
  *Bjørn 27.11.2026 · kode `src/calc/bom/engine.ts`, `src/foga/recipes.ts`, `src/cost/itemDefs.ts`, `src/cost/own-list.ts` · test `src/calc/wallWires.test.ts`*

## T · Takdrager

- **T1 Profil.** 292 (80 × 20), maks 6 m i én lengde, kappet senteravstand − 40, med 2 × 600 i hver ende (en oppe og
  en nede, i ytterkamrene). Underkant 2460, topp i flukt med veggene (2540).
  *Bjørn 31.10.2026 og 6.11.2026 · `rules.beam`, `RECIPES.beam` · kode `src/calc/bom/engine.ts` · test `src/calc/bom/engine.test.ts`*
- **T2 Deling.** En strekning deles i færrest mulige lengder på maks 6 m, så like som mulig, med skjøter i hele meter:
  7 → 4 + 3, 13 → 5 + 4 + 4. Det er stolpe i hver skjøt. En halv meter legges sist på løpet, på den siste lengden
  (7,5 → 4 + 3,5), og skjøtes på etter T18.
  *Bjørn 31.10.2026 · `rules.beam.max` · kode `src/calc/beams/beamSegments.ts`, `src/calc/beams/beams.ts` · test `src/calc/calc.test.ts`*
- **T3 Standard takdrager.** Legges langs de åpne sidene av standen. En ende mot en vegg deler veggens stolpe.
  *Bjørn 31.10.2026 · kode `src/calc/beams/beams.ts` · test `src/calc/calc.test.ts`*
- **T4 Vegg deler drageren.** Der en vegg møter eller krysser en takdrager i en av veggens stolper, også enden av en
  innervegg og også utenfor metrelinjene (V9), deles drageren og deler veggens stolpe. Hver side er egen
  lengde etter T2. Krysser veggen mellom stolpene, gjelder T17.
  *Bjørn 1.11.2026 og 14.11.2026 · kode `src/calc/beams/beams.ts`, `src/calc/beams/wallLines.ts` · test `src/calc/calc.test.ts`, `src/calc/beams/offGridWalls.test.ts`*
- **T5 Tverrdrager.** Fra hver 6 m-skjøt går en tverrdrager inn til motstående vegg eller side. Den går videre forbi en
  vegg som møter eller krysser den, delt på veggens stolpe, og stopper bare der en vegg går langs linjen.
  *Bjørn 1.11.2026 · kode `src/calc/beams/beams.ts` · test `src/calc/calc.test.ts`*
- **T6 Følger standveggene.** En øy har ingen standvegger og får ingen standard takdrager, men kan slå dem på. Kunden kan
  velge bort takdragerne (`Variant.noBeams`); da står veggene fritt (S2).
  *Bjørn 1.11.2026 og 3.11.2026 · kode `src/domain/walls.ts` · test `src/calc/beams/supportBeams.test.ts`*
- **T7 Støttedrager.** En standvegg med et fritt spenn på 6 m mellom to punkter som holder den (hjørne, T, en takdrager
  som hviler på den) får én støttedrager 3 m fra hjørnet. Den går rett inn til det første den møter, en vegg eller en
  takdrager: deler stolpen på en vegg eller stolpe, henger på krok på lengden av en drager, og stopper foran en vegg
  langs linjen. Et lengre spenn får én per 6 m. Den er en standard takdrager. Uten takdrager blir det fotplater (S2).
  *Bjørn 3.11.2026 · `rules.beam.supportSpan` · kode `src/calc/beams/supportBeams.ts` · test `src/calc/beams/supportBeams.test.ts`*
- **T8 Innvendig takdrager.** Tegnes av kunden, rett innenfor standen i hele og halve meter: uten Shift i hele meter,
  med Shift eller «Fin» i 500 fra et punkt på halvmeterrutenettet (da gjelder T15 der den ikke treffer stolper), minst en
  halv meter, aldri langs en vegg eller oppå en annen takdrager, også når endene står på en halv meter. Dra i Velg flytter
  den i hele meter, med Shift eller «Fin» i 500 langs drageren (og 50 mm på tvers, T15). Samme profil, høyde og deling
  (T1, T2) som standard.
  *Bjørn 1.11.2026 og 15.11.2026; også 28.11.2026 · kode `src/domain/innerBeams.ts`, `src/calc/beams/innerBeams.ts` · test `src/domain/innerBeams.test.ts`*
- **T9 Krok.** En ende som treffer en annen takdrager henger på den med krok: ingen stolpe der, og drageren den henger
  på deles ikke. Én krok per krokpunkt, i 01 som en T over drageren: enveis (ett ben) når dragere henger fra én side,
  toveis (to ben) fra begge. Festes med M5 maskinskrue i 503. Plukkes hel, uten eget art.nr. og uten kost eller pris.
  *Bjørn 1.11.2026, 10.11.2026; også 15.11.2026 · `RECIPES.beam.hook` · kode `src/calc/beams/innerBeams.ts`, `src/calc/beams/beamHooks.ts` · test `src/calc/beams/innerBeams.test.ts`, `src/calc/beams/beamHooks.test.ts`*
- **T10 Kryss.** Der to tegnede takdragere krysser, går det lengste spennet gjennom og det korteste deles og henger på
  krok på hver side. Like lange: den først tegnede går gjennom. En tegnet drager som krysser en standard deles likt.
  Ligger de i hver sin høyde, deles ingen av dem (T16).
  *Bjørn 1.11.2026 · kode `src/calc/beams/innerBeams.ts` · test `src/calc/beams/innerBeams.test.ts`*
- **T11 Vegg langs drageren vinner.** Havner en vegg (innervegg, romside, dør, standvegg) langs en tegnet takdrager,
  bygges ikke den biten. Drageren stopper på veggens stolper, veggen regnes ikke som holdt av den, og drageren kommer
  tilbake når veggen flyttes bort. Over et rom er lov: drageren hviler på veggene rundt det.
  *Bjørn 1.11.2026 · kode `src/calc/beams/innerBeams.ts` · test `src/calc/beams/innerBeams.test.ts`*
- **T12 Egne stolper.** En tegnet takdrager har stolper bare i frie ender og 6 m-skjøter (ikke i halvmeterskjøten, T18), og ingen tverrdrager. Under
  hver egen stolpe står fotplate 750 med 795 på tvers av drageren; den faller bort der en drager fra den andre retningen
  (tegnet eller støttedrager) møter stolpen.
  *Bjørn 1.11.2026 · kode `src/calc/beams/innerBeams.ts`, `src/calc/beams/beams.ts` · test `src/calc/beams/innerBeams.test.ts`*
- **T13 Over tekstilvegg.** En takdrager kan ikke kobles på en tekstilvegg (InFrame eller frittstående, begge 43TX).
  Tar drageren og en tekstilramme som når opp til dragerens underkant samme plass i plan, heves hele løpet (lengdene i
  samme rette linje som møtes ende mot ende) 80 mm, eller mer over en høy ramme (T19). Gjelder alle takdragere. Bare fysisk konflikt teller, ikke innsyn.
  *Bjørn 6.11.2026 · `RECIPES.beam.lift` · kode `src/calc/beams/beamLift.ts` · test `src/calc/beams/beamLift.test.ts`*
- **T14 Skjøt.** Hver stolpe et hevet løp hviler på, også en veggstolpe, får 94 × 80 med 609 ned i stolpen. Der en hevet
  drager henger på en som ikke er hevet, eller omvendt, står samme stykke med 600 mot den andre drageren, i høyden til
  drageren som henger der.
  *Bjørn 6.11.2026; også 8.11.2026 · `RECIPES.beam.lift` · kode `src/calc/beams/beamLift.ts` · test `src/calc/beams/beamLift.test.ts`*
- **T15 Fritt plassert innvendig takdrager.** En tegnet takdrager kan flyttes ut av meterrasteret på tvers av sin
  retning (50 mm-steg), som oftest for å henge lys der det trengs. Treffer den en systemvegg mellom stolpene (også over
  et dørstykke), henger den på krok 01 satt som T over toppskinne 92; krysser den veggen, deles den der og henger på
  toveis krok. Kryss med andre dragere mellom hele meter finnes som ellers (T10), og en støttedrager stopper på den.
  En fri ende får egen stolpe med fotplate, også utenfor rasteret. Er den hevet over en tekstilvegg (T13), står
  94 × 80 med 600 oppå veggen i stedet for kroken. Bare tegnede dragere flyttes; en ledig stolpe brukes alltid.
  Kroken plukkes av Production uansett hvem som betaler. En drager på krok holder veggen der, som en drager på en
  stolpe: fotplatene (S-reglene) og støttedrageren (T7) regnes for hver strekning mellom holdte punkter, med platene
  fortsatt på stolpene. I planen flytter Shift + dra i Velg drageren på tvers i 50 mm-steg (på berøring: «Fin» i pillen, på
  så lenge drageren er valgt); en hel meter setter den tilbake i rasteret. Mållinje fra hver ende til nærmeste stolpe eller krok langs veggen eller drageren den henger på, på
  drageren som flyttes eller er valgt, og på arbeidsordrens plan for alle slike dragere så montøren kan måle ut.
  *Bjørn 10.11.2026 · `RECIPES.beam.hook`, `RECIPES.beam.lift` · kode `src/domain/innerBeams.ts`, `src/calc/beams/innerBeams.ts`, `src/calc/beams/beamHooks.ts`, `src/calc/beams/beamLift.ts`, `src/calc/wallSupports.ts`, `src/calc/beams/supportBeams.ts`, `src/calc/beams/beamOffsets.ts`, `src/ui/pages/workorder/WorkOrderPage.tsx` · test `src/calc/beams/offGridBeams.test.ts`, `src/domain/innerBeams.test.ts`*
- **T16 Hel lengde over et annet nivå.** Hele lengder går foran. En hevet drager (T13) ligger en dragerhøyde over de
  andre, så der en hevet og en ikke hevet drager krysser, deles ingen av dem (unntak fra T10): den hevede ligger løst
  oppå den andre, og det står ikke noe 94 × 80 i krysset. Det gjelder begge veier, også når det er drageren som går
  gjennom som er hevet. På samme måte går en hevet drager over en systemvegg mellom stolpene uten å deles (T15). Der
  holder den ikke veggen: en drager som bare ligger oppå, uten stolpe, krok eller skjøtestykke, er ingen støtte, så
  veggen får fotplater som uten drageren (S-reglene). Den deles fortsatt på en stolpe (T4, T14). Løst oppå er nok så lenge den
  hele lengden er høyst 6 m (T2) og festet i hver ende til en stolpe, en vegg eller en tverrgående drager; blir den
  lengre, står skjøten i krysset som før, med 94 × 80 oppå. En ende som henger på en drager (T9) er uendret. To hevede
  dragere ligger i samme høyde og følger T10.
  *Bjørn 10.11.2026 · `rules.beam.max` · kode `src/calc/beams/beamLift.ts`, `src/calc/context.ts` · test `src/calc/beams/beamLift.test.ts`*
- **T17 Uten stolpe heves.** En standard takdrager (langs siden, tverrdrager) som krysser en vegg mellom veggens
  stolper, finner ingen stolpe å hvile på: hele løpet heves over veggen som ved T13, med 94 × 80 på stolpene (T14), og
  ligger løst oppå veggen (T16). En vegg langs drageren stenger den strekningen, også utenfor metrelinjene (T11), og
  drageren deler veggens endestolpe. En tegnet takdrager henger fortsatt på krok der den møter en vegg mellom stolpene
  (T15), og en støttedrager (T7) stopper på krok der.
  *Bjørn 14.11.2026 · kode `src/calc/beams/beamLift.ts`, `src/calc/beams/beams.ts`, `src/calc/beams/supportBeams.ts`, `src/calc/beams/innerBeams.ts`, `src/calc/beams/wallLines.ts` · test `src/calc/beams/offGridWalls.test.ts`*
- **T18 Halv meter skjøtes på.** En takdrager kappes aldri til en lengde som 1460. En lengde i hele og halve meter er en
  hel lengde og en 500 (kappet 460, med 2 × 600 i hver ende som alle lengder, T1) skjøtet ende mot ende med en stående 92
  på 80 mm: de 2 × 600 i enden av hver drager går inn i 92-stykket, som i en stolpe. Det står ingen stolpe i den
  skjøten. Tilbudet har samme meterpris (lm).
  *Bjørn 15.11.2026; også 10.11.2026 · `RECIPES.beam.half` · kode `src/calc/bom/fromVariant.ts`, `src/calc/bom/engine.ts`, `src/calc/lines/beams.ts`, 3D `src/calc/built.ts` (`beamJoints`) · test `src/calc/beams/halfBeams.test.ts`, `src/calc/built.test.ts`*
- **T19 Ingen hevet drager over 3 m.** En hevet takdrager (T13) går ikke høyere enn en hel 3040-stolpe på 40 mm
  justeringsfot, topp 3080 (`rules.beam.maxTop`). Høyden løftet tar er det korteste 94-stykket som går klar av den
  høyeste rammen under en hevet drager (en tekstildør regnes som en ramme i sin høyde, X21): 80 for en ramme i veggens høyde, ellers en av hevelengdene (V19), så toppen blir
  2540 + lengden. Alle hevede dragere ligger i samme høyde (T16), og stykkene i T14 og T15 er like lange. En ramme som
  når høyere enn en hevet drager går klar av (toppen minus dragerhøyden, 3000 i dag), tar drageren bort: lengdene over
  den bygges ikke, med stolper og fotplater bare de trengte, og det samme gjelder dragere som henger på dem (T9).
  Veggene drageren holdt får da støtte etter S-reglene, og kunden betaler den, også under arrangørens vegger (en
  drager følger av standveggene, og den som fjerner den betaler støtten veggene da trenger). Hintet i veggskuffen sier
  det, og pillen til tekstilen viser «uten takdrager». Grensen er utledet av regelverdien, ikke skrevet i koden.
  *Bjørn 28.11.2026 · `rules.beam.maxTop`, `RECIPES.beam.lift`, `rules.wall.raise.lengths` · kode `src/calc/beams/beamLift.ts`, `src/calc/context.ts`, `src/calc/bom/engine.ts`, `src/ui/editor/scene3d/build/frame.ts` · test `src/calc/beams/tallLift.test.ts`*

## D · Dør og forheng

- **D1 Dør.** Fogas ferdige dør: karm i 292 med lås 410 ferdig montert, plukkes som ett dørblad. Bladet er 2000 høyt og
  950 bredt, sentrert i lysåpningen og hengslet på innsiden av stolpen. Lås og nøkler følger alltid med.
  *Bjørn 31.10.2026 og 1.11.2026; også 6.12.2026 · `RECIPES.door`, `rules.door` · kode `src/foga/recipes.ts` · test `src/domain/doors.test.ts`*
- **D2 Overstykke.** 20 mm luft under bladet og 10 mm over, regnet fra stolpen på 2490 uten fot: overstykket er
  2490 − 20 − 2000 − 10 = 460, med toppskinne 92 og bunnskinne 91 (960 med 600) og HDF 976 × 406 (lysåpningen 390 + 16, V24), bygd som en
  veggmodul (91 med kanalen opp). Forheng får samme overstykke, men med **92 i bunn**: forhenget henger i en glider i
  sporet (Bjørn 6.11.2026). Dør og forheng har samme overstykkeplate, 976 × 406 (Bjørn 8.12.2026): 92-en er 10 høyere
  enn 91-en, så den henger 10 lavere, og forhenget slutter 10 lavere enn døråpningen. Seksjonen `openingSection` gir
  skinner og plate; stykklisten og kalkylen leser den, og 3D tegner overstykket kalkylen bygde (`Built.sections`). En åpning
  med et produkt katalogen ikke kjenner, regnes og tegnes som dør.
  *Bjørn 31.10.2026, 6.11.2026 og 8.12.2026 · `RECIPES.door` · kode `src/foga/section.ts`, `src/calc/built.ts`, `src/calc/bom/engine.ts`, `src/ui/editor/scene3d/build/doors.ts`, `src/domain/doors.ts`, `src/ui/editor/scene3d/build/walls.ts`, `src/ui/editor/plan/elevation.tsx` · test `src/calc/calc.test.ts`, `src/calc/built.test.ts`, `src/calc/bom/engine.test.ts`, `src/domain/doors.test.ts`*
- **D3 Hvor den kan stå.** Aldri i en standvegg. Lov i innervegg, romside, på tom gulvkant og mot åpne sider; mot gangen
  slår bladet alltid inn i standen. En åpning er aldri veggmeter, men teller som vegg for takdragerne.
  *Bjørn 31.10.2026 · kode `src/domain/walls.ts`, `src/domain/doors.ts` · test `src/domain/edit.test.ts`*
- **D4 Døren følger rommet.** Flyttes eller endres et rom slik at døren ville havnet i en standvegg, flyttes døren til
  nærmeste modul på rommet der den kan stå. Flyttet nektes bare når rommet ikke har noen slik modul.
  Hvilket rom en dør hører til, leses av hvor den står: også en dør i en modul en tegnet vegg deler med en romside.
  *Bjørn 2.11.2026 · kode `src/domain/doors.ts` · test `src/domain/doors.test.ts`*
- **D5 Dørbladets oppbygning.** Rammen er 292 med 80 synlig forfra, så bladet er 20 tykt. Stående profiler går i full
  høyde (2000), liggerne sitter mellom dem. Én veggplate (samme HDF som i veggen) i kanalene, og bare platen har
  dørfargen; rammen er alu. To hengsler 403, ett nær toppen og ett nær bunnen (150 inn). Lås 410 med sort rosett og
  vrider på den frie stolpen; utsiden tegnes og settes likt på innsiden (innvendig er det egentlig en smal stålvrider).
  Print over døren vises bare i lysåpningene: på overstykket mellom 91 og 92 (960 × 390) og på dørbladet innenfor
  292-rammen (790 × 1840); rammen og skinnene dekker sin stripe av bildet, som stolpene mellom veggplatene.
  Gjelder 3D og veggtegningen i skuffen; døren plukkes fortsatt som én enhet (D1).
  *Bjørn 6.11.2026 · `RECIPES.door` · kode `src/ui/editor/scene3d/build/doors.ts`, `src/ui/editor/plan/elevation.tsx`, `src/domain/doors.ts` · test `src/ui/editor/scene3d/build.test.ts`, `src/domain/doors.test.ts`*
- **D6 Forhengets farge.** Forheng finnes i sort, grå og blå; sort er standard. Samme art.nr og pris, fargen står på
  linjen («Forheng med overstykke · sort»), og to forheng i ulik farge er to artikler. Dørbladet tar veggfargene (RAL).
  *Bjørn 14.11.2026; også 3.11.2026 og 18.11.2026 · `fabrics` på 6131 · kode `src/catalog/defaultCatalog.ts`, `src/calc/lines/doors.ts`, `src/domain/doors.ts` · test `src/domain/doors.test.ts`, `src/ui/editor/wallPen.test.ts`*

- **D7 Fri slagside.** En dør trenger 1 m² fri gulvflate på siden bladet slår til: modulens 1 m bredde og 1 m ut fra
  veggen, innenfor standen, uten vegg eller frittstående tekstil inn i flaten (vegger langs kantene, som dørens egen
  og en vegg som møter ved hengslet, teller ikke) og uten møbel eller disk i den. Møbler og disker kan heller ikke
  settes eller flyttes inn i flaten, så de ikke stenger for folk som går (Bjørn 15.11.2026). To dørers flater kan
  heller ikke overlappe, av sikkerhetshensyn (Bjørn 15.11.2026). Er siden ikke fri,
  snus dørbladet; er ingen side fri, settes ikke døren. En senere endring som ville stengt begge sider av en dør,
  nektes med melding. Mot gangen slår døren alltid inn (D3), så der må innsiden være fri.
  Gjelder alle dører likt: Flex-dør, tekstildør og forheng leses som én dørliste (`allDoors`, Bjørn 7.12.2026); hver
  lagres der den følger med av seg selv (Flex-døren der den står, tekstildøren på tekstilveggen).
  *Bjørn 15.11.2026, 7.12.2026 · kode `src/domain/doors.ts`, `src/domain/objects.ts`, `src/ui/editor/edits.ts` · test `src/domain/doorSwing.test.ts`*
- **D8 Dør utenfor hele meter.** En dør eller et forheng kan stå utenfor metrerutenettet (i 250). Døren har alltid sin
  egen 1000-modul; resten av veggen legges i hele moduler med den korte modulen (250, 500 eller 750) nærmest døren, for
  eksempel 1000 · 250 · dør · 1000 · 750. Korte moduler har egne art.nr (6121–6123), plassholderpris som hel meter.
  Gjelder også romsider. Hyller og feltfarge bare på hele 1000-moduler.
  Veggens brudd settes bare ett sted, når veggene skrives på nytt (`replaceWalls`), fra der dørene står; flyttes eller
  endres et rom, beholder dører og forheng sin plass på siden. Kalkylen teller de korte modulene med sine art.nr.
  **Flytt og roter som en ting** (Bjørn 6.12.2026: en dør er ikke vegg, men blad og overstykke som en enhet, med ett
  felles grep for alle ting): i Velg dras døren selv, som et møbel. Et drag på døren flytter døren, ikke veggen, og et
  klikk velger den. Med Dør-pennen og i 3D har den et flyttegrep midt på. Døren tas ut (som Delete, se under) og settes der den slippes, slik Dør-pennen ville satt den: i veggmodulen der, i 250 langs en vegg med Shift
  eller Fin, eller på en tom rutelinje med sin egen veggmodul. Den beholder id, bladfarge, slagside og hengselende, og
  følger D7. Kan den ikke stå der, stopper den på siste plass bakover langs draget der den kan. Pillen viser «flyttet N».
  Roter gjør det samme som på veggen den står i: snu-grepet til veggens gruppe (M6), når gruppen står fritt.
  Dør-pennen med Shift eller Fin setter en ny dør eller et forheng på en vegg i 250, midt på pekeren, med de samme grensene.
  **Slett** (Bjørn 6.12.2026, som tekstildøra): står døren mellom to ting (vegg på begge sider, i linje, hjørne eller
  T, eller enden av en tekstilvegg), blir modulen vegg, så veggen lukkes. Står den ytterst på veggen med fri ende, eller
  alene, blir ingenting igjen: veggen slutter der døren begynte. En romside lukkes alltid.
  **Det som henger sammen, flyttes sammen** (Bjørn 6.12.2026): en dørseksjon (en vegg med bare dør, slik Dør-pennen
  setter den på en tom linje) i linje med en vegg som skyves, følger med veggen.
  Dørseksjonen er døren sin egen 1000-modul og oppfører seg som døren, ikke som vegg (Bjørn 7.12.2026: godt nok, ingen
  ombygging til dør helt uten modul).
  **Lagres der den står** (Bjørn 6.12.2026): en dør eller et forheng lagres med sine to punkter (`Variant.doors`), ikke
  som modul nr. N i en vegg. Den leses i veggmodulen den står i; skrives veggene på nytt, står den der den sto. En dør
  ingen vegg står under, slettes når veggene skrives på nytt. Skisser fra før dette åpnes ikke (versjon 8).
  *Bjørn 15.11.2026 · `Wall.breaks`, `Variant.doors` · kode `src/domain/doorList.ts`, `src/domain/grid.ts`, `src/domain/replaceWalls.ts`, `src/domain/rooms.ts`, `src/domain/doors.ts`, `src/domain/edit.ts`, `src/ui/editor/plan/grips.ts`, `src/ui/editor/plan/pointer/opening.ts` · test `src/domain/doorList.test.ts`, `src/domain/doors.test.ts`, `src/domain/edit.test.ts`, `src/domain/moduleSpans.test.ts`, `src/domain/doorOffMetre.test.ts`, `src/ui/editor/plan/doorGrip.test.ts`*
## R · Rom

Et rom er ikke en egen ting i skissen, men det vegger og en dør lukker (Bjørn 11.12.2026, «messe-LEGO»): appen kjenner
det igjen av hvor veggene og døren står, likt for systemvegger, tekstilvegger og standvegger. Rommet styrer bare grep
og oppførsel; farge og dekor følger platene og feltene (V15–V17).

- **R1 Rom er vegger og en dør.** Vegger som lukker et område med en dør (Flex-dør, forheng eller tekstildør) i en av
  sidene, er et rom. Et lukket område uten dør er bare vegger (Bjørn 11.12.2026). Sidene kan være systemvegger,
  tekstilvegger og standvegger om hverandre; en ende som står med flaten mot en systemvegg (en ramme på standveggen
  eller en 194, inntil 40 mm fra linjen) lukker mot veggens linje (X22). Området leses av hvor veggene står, hver gang;
  lagret er bare at det er et rom og navnet, funnet igjen ved døren og siden av den rommet ligger på. Veggene rundt er
  vanlige vegger med alle verktøyene sine (ingen egen «romvegg»). Holdes veggene ikke lenger rundt et lukket område med
  døren, er det ikke noe rom; kommer de tilbake, er rommet der igjen. Et rom bygger bare veggene som ikke finnes: står
  det inntil en standvegg, gjenbrukes den, og to rom side om side deler veggen. Bakrom-knappen setter et 1 × 1-rom i et
  ledig hjørne og tegner bare veggene som mangler (Bjørn 11.12.2026). Skisser fra filversjon 10, der et rom var en egen
  ting med egne vegger, åpnes og gjøres om: veggene blir vanlige vegger med fargen og høyden de hadde, og rommet med dør
  blir rom igjen med navnet sitt.
  *Bjørn 31.10.2026 og 11.12.2026; også 12.12.2026 · kode `src/domain/areas.ts`, `src/domain/rooms.ts`, `src/persistence/migrations/v10.ts` · test `src/domain/rooms.test.ts`, `src/persistence/file.test.ts`*
- **R2 Form.** Et rom har ikke tak. Omrisset er rettvinklet (rektangel, L, U, T, Z) uten hull. En L kan dras til et
  rektangel; et rektangel blir L bare ved å tegne vegger. Et område som er selve standen (bare standvegger og åpne
  sider rundt), er ikke et rom.
  *Bjørn 31.10.2026 · kode `src/domain/outline.ts`, `src/domain/areas.ts` · test `src/domain/rooms.test.ts`*
- **R3 Når rommet blir til.** Det gjelder uansett hvordan området blir lukket: en vegg tegnet, en dør satt, en vegg
  dratt på plass (i planen eller i 3D) eller dratt i et endegrep. Et drag ses som én endring fra der det begynte, så et
  område som var lukket med dør før draget, forblir vegger. Rommet blir eget angresteg, og toasten sier det. Navnet er
  Bakrom om ikke et annet er valgt (Bakrom, Lager, Møterom i pillen; Bjørn 11.12.2026: bakrom og lager er i praksis det
  samme), for rom av alle profiler. En Flex-dør uten egen slagretning slår ut av rommet; duken på innsiden av
  tekstilveggene og tekstildøren settes til «ingen duk» én gang (X20). En frittstående tekstilvegg inne i rommet blir
  stående som den er (Bjørn 21.11.2026).
  *Bjørn 31.10.2026 og 15.11.2026; også 11.12.2026 · kode `src/domain/rooms.ts`, `src/ui/editor/useCloseRooms.ts` · test `src/domain/rooms.test.ts`, `src/ui/editor/plan/nextArea.test.ts`*
- **R4 Flytte og fjerne.** Et klikk på gulvet i rommet velger det, og et drag i gulvet (eller flyttegrepet, R8) flytter
  rommet med møblene i det. Alle sidene flyttes: en vegg langs en side går med hel, med rammer, dekor, folie og hyller,
  og vegger som ender på siden blir lengre eller kortere. En side som er en standvegg eller en vegg et annet rom også
  har, blir stående der den er, og rommet tegner sin egen vegg der siden havner, i dørens profil: systemvegg for en
  Flex-dør, frittstående tekstilvegg for en tekstildør (Bjørn 11.12.2026). Et bakrom flyttet ut av hjørnet tegner
  slik veggene som mangler; flyttes det tilbake, går de bort igjen (R1). Dørene følger rommet. En side på en vegg som
  går videre forbi rommets hjørner, blir også stående: rommet glir langs veggen, og veggen deles der rommets vegger
  møter den (en T; tekstilvegger og rammer på en vegg får egen 194 der, også der rommets dør treffer en ramme, X23), og blir hel igjen der rommet gikk fra
  (Bjørn 11.12.2026), også der en dørkarm delte den (Bjørn 12.12.2026). En slik vegg blir aldri kortere av at rommet
  flyttes; den vokser bare ut i åpent gulv der rommets hjørne trekker den med. En side som havner på linjen til en
  vegg som står, systemvegg eller tekstilvegg likt, blir den veggen: rommets egen vegg der går bort, og en tekstilvegg
  den møter i linje eller ligger over, tar den opp og beholder duk og farge med ny størrelse (Bjørn 12.12.2026). Slik
  settes et løst rom inn mot en vegg eller i et hjørne, og et bakrom flyttes tilbake dit det kom fra. Delete på et valgt rom tar bort veggene bare
  rommet bruker og dørene i dem; en vegg det deler med et annet rom, en standvegg og en vegg som går videre forbi
  rommet, blir stående (Bjørn 11.12.2026).
  *Bjørn 31.10.2026 og 11.12.2026; også 13.12.2026, 15.12.2026 og 16.12.2026 · kode `src/domain/roomSides.ts`, `src/domain/rooms.ts`, `src/domain/joints.ts` · test `src/domain/roomSides.test.ts`, `src/domain/rooms.test.ts`*
- **R5 Steg.** Uten Shift flyttes og strekkes rommet i hele meter fra der det står; med Shift, eller «Fin» i rommets
  pille, i 250, i planen og i 3D. Et drag i planen flytter rommet til hele meter på rutenettet: står det utenfor etter
  Fin, er første steg til nærmeste linje, så det kan settes inntil en vegg igjen uten Fin (Bjørn 13.12.2026). Et rom med tekstildør har også «Fri» (10 mm), siden tekstilvegger er frie lengder
  (X22). En dør på en side som ikke flyttes, beholder plassen sin (D8); døren går bare med når siden den står langs, eller
  veggen den står i, flyttes hel. En dør blir aldri bredere eller smalere av et grep.
  *Bjørn 14.11.2026, 11.12.2026 og 13.12.2026; også 12.12.2026 · kode `src/domain/roomGrips.ts`, `src/domain/roomSides.ts`, `src/domain/outline.ts`, `src/domain/grips.ts` (`gridMoves`), `src/ui/editor/drag.ts` · test `src/ui/editor/plan/roomGrip.test.ts`, `src/domain/roomSides.test.ts`, `src/ui/editor/drag.test.ts`*
- **R6 Vegg langs en vegg.** Ligger en vegg på samme linje som en annen vegg med andre modulgrenser, bygges bare
  strekningen som mangler, regnet etter hvor veggene står og ikke etter modulene. Det som bygges av en modul som bare
  delvis mangler, er en del av den modulen med egen stolpe (V10).
  *Bjørn 14.11.2026 · kode `src/domain/walls.ts` · test `src/domain/rooms.test.ts`*
- **R7 Systemvegger i 250.** Et grep eller et drag som flytter systemvegger rundt et rom, setter dem bare i
  250-rutenettet og aldri kortere enn en modul kan være (V1); går det ikke, flyttes ikke siden.
  *Bjørn 14.11.2026 · kode `src/domain/roomSides.ts` · test `src/domain/roomSides.test.ts`*
- **R8 Grep på valgt rom.** Et valgt rom viser grep som en valgt disk (K14), i Velg: ett midt på hver side og ett i
  hvert hjørne av boksen rundt (flytter de to sidene av boksen som møtes der, med alle sider av omrisset som ligger på
  dem). Hele siden tar også tak i sidens grep, så en side mot en standvegg kan dras. Et klikk der velger det samme som uten rommet valgt: døra, veggen eller en tekstilvegg på den, også en ramme på standveggen inne i rommet, så den kan slettes (Bjørn 16.12.2026: rammene som blir igjen inne i et bakrom tegnet over rammer på standveggen). Et grep flytter i stegene i R5;
  hver vei for seg stopper der rommet fortsatt får plass. En side flyttes ved å flytte det som står på den (R4). En
  side på en vegg som går videre forbi rommets hjørne (Bjørn 12.12.2026): dras den inn, løsner den fra veggen, veggen
  blir stående hel, og rommet tegner sin egen vegg der siden havner; dras den ut, går rommets egne vegger på siden med,
  og veggen forbi hjørnet blir stående, så ingenting står igjen inne i rommet. En dør som står (R5) på en side som
  flyttes ut, får vegg ved siden av seg: Flex-veggen rundt døra vokser, og ved en tekstildør fyller en ny tekstilvegg
  fra døra til hjørnet (Bjørn 12.12.2026). Dras siden inn igjen, krymper veggen ved døra, og når siden står ved
  dørens ende, går den bort, og døra står i hjørnet. Inn gjennom døra går det ikke. Under
  draget vises rommet slik slipp lagrer det, med målet i pillen og det rommet gir fra seg skravert, og møbler som må
  flytte, der de havner. Går det ikke i noen retning: «Rommet får ikke plass slik». Midt i rommet (der navnet står)
  står et flyttegrep, et større rundt grep med fire piler, under navnet: det flytter hele rommet som et drag i gulvet.
  Det vises med en penn i hånden, ikke i Velg, der hele rommet flyttes ved å dra i gulvet. Grepene virker også med
  Vegg- og Tekstil-pennen: et valgt rom forblir valgt når pennen velges. Et drag i en vegg rundt rommet flytter veggen,
  som andre vegger. Grepene er like for rom av alle profiler (Bjørn 11.12.2026), i planen og i 3D.
  *Bjørn 15.11.2026, 11.12.2026 og 16.12.2026; også 29.11.2026 og 15.12.2026 · kode `src/domain/areaGrips.ts`, `src/domain/roomGrips.ts`, `src/ui/editor/plan/grips.ts`, `src/ui/editor/plan/pointer/select.ts` · test `src/domain/areaGrips.test.ts`, `src/ui/editor/plan/roomGrip.test.ts`, `src/ui/editor/plan/pointer/select.test.ts`*

## X · Tekstilvegg (43TX)

- **X1 Én tekstilvegg.** InFrame og frittstående er samme produkt, samme 43TX-ramme med duk: frittstående er InFrame på
  fotplater. Bare monteringen er ulik: på en systemvegg festes rammen med 520 til stolpene og har duk på siden ut fra
  veggen; på fotplater står den fritt og har duk på begge sider (hver side kan være uten, X20). Reglene for selve rammen (mål, stag, skjøt, hjørner i
  rammen, duk og trykkfil) er de samme. En strek på en systemveggs linje monteres på veggen (på siden streken startet
  fra), en strek alle andre steder står på fotplater. I skissen er hver tekstilvegg derfor lagret likt: én strek i
  planen (fra, til, side A og B, høyde), uten adresse på en vegg. Hvordan den er montert, leses av hvor den står
  (X13). Slik tegnes, kobles og løses alle tekstilvegger med samme system (Bjørn 21.11.2026: «veggmontert er bare enda
  en kobling»). Felles for vegg og disk: rammen er montert når den står mot en Flex-flate den kan festes til, og bare
  det plassen ikke kan fortelle, lagres (Bjørn 5.12.2026). En frittstående ramme kan aldri stå på en veggs
  monteringslinje (veggens fotplater holder den minst 220 mm unna, F2), så på vegg lagres ingenting. En disk står på
  innsats over en fri rammes fotplater (K23), så en fri ramme inntil disken står der en montert gjør: der lagres disken
  rammen er montert på (K24).
  *Bjørn 31.10.2026, 6.11.2026, 7.11.2026 («frittstående er InFrame på fotplater»), 21.11.2026 og 5.12.2026; også 29.11.2026 · kode `src/domain/textile/brush.ts`, `src/domain/textile/mounts.ts` · test `src/domain/textile/brush.test.ts`, `src/domain/textile/mounts.test.ts`*
- **X2 Ramme på systemvegg.** Hvor rammen står, avgjør X19. Fyller den et spenn, er bredden spenn − 20 − 20 (c/c − 40, sentrert i spennet, X9); brutto over en fri ende er den c/c + 40. Høyde 2540 eller tekstilens egen. 43TX gjæret,
  2B + 2H, 617 i alle fire hjørner, festet med 520 (med 503) til stolpe 94, inntil stolpens flate uten luft (rammen
  står 20–60 mm ut fra veggens linje). Antall 520 følger fotplateregelen (S3, S4, X8): ingen mer enn 3 m fra hverandre,
  og en 92LTX teller som én (Bjørn 21.11.2026). Forskjellen fra fotplater: på vegg har rammen alltid minst to 520, også
  under 1 m, for én brakett holder den ikke oppreist slik én bred fotplate holder en kort ramme; i et koblet hjørne
  faller én bort. 520 sitter på stolpene rammen når over, og der en stående 43TX ligger over stolpen, er det en plassholderkobling (X19). Stående stag i 90 hindrer at et fritt spenn i rammen kollapser innover, og har
  ingenting med fotplatene å gjøre: maks 3000 fritt spenn mellom stående (rammesidene teller), lengde H − 80, med 600 i hver ende: duken trekker mest på midten. Rammen regnes med samme
  funksjon som på fotplater (X1, `runFrame`); bare duk på én side og 520 i stedet for fotplater skiller.
  *Bjørn 31.10.2026 (fabric.js er fasit), stag 7.11.2026, stag etter fotplateregelen i stedet for hver 2 m 28.11.2026, ingen luft mot stolpen og 520 etter fotplateregelen 21.11.2026 · `rules.textile.inFrame`, `RECIPES.textileFrame` · kode `src/calc/textile/inFrame.ts`, `src/calc/textile/free.ts` · test `src/calc/fabric.test.ts`, `src/calc/textile/corners.test.ts`*
- **X3 Trykkfil.** Ramme + 2 × bleed (20), levert i 10 %. Tilbudet lister trykkfilene kunden leverer, med filmål og
  filnavn, og trykklisten kan lastes ned som CSV der. Bleed, filskala og de andre målene for rammen endres under Regler på
  Kostgrunnlag og gjelder også kalkylen.
  *Bjørn 31.10.2026; også 6.11.2026, 7.11.2026 og 8.11.2026 · `rules.textile.inFrame` · kode `src/calc/textile/inFrame.ts` · test `src/calc/fabric.test.ts`*
- **X4 Plass på veggen.** InFrame står aldri over en åpning og overlapper ikke en annen på samme side; det er
  kollisjonsdelen av X19, ingen egne forbud. Standvegg har bare innsiden, innervegg begge. To rammer på samme
  flate kobles ikke sammen; to rammer på vegger i rett vinkel kobles i hjørnet (X7).
  *Bjørn 30.10.2026 og 21.11.2026 · kode `src/domain/textile/inFrame.ts` · test `src/domain/decor.test.ts`*
- **X5 På fotplater (frittstående).** Samme ramme som X2, på fotplater, med tekstil på begge sider (trykt, hvit, kundens egen eller ingen, X20), høyde fri som på vegg (X14, X18), minst
  like lang som korteste ramme (X17). Tegnes med samme verktøy som veggen og disken (Bjørn 14.11.2026: ett tegneverktøy, alle pensler på samme
  grid): et klikk på gulvet setter 1 m, et drag vokser fra modulen du ser i hele meter, med Shift eller «Fin» er
  tegnestørrelsen 250 (som V1). Den kan stå overalt der volumet tillater det (F1, F2): langs en systemvegg, i T mot
  den, ende mot ende med den. Inntil en systemvegg uten å være montert står den bare der, den er ikke koblet (M1). Den
  kan ha dør (X21) og lukke rom (X22).
  *Bjørn 31.10.2026 og 21.11.2026 · `rules.textile` · kode `src/domain/textile/free.ts` · test `src/domain/textile/free.test.ts`*
- **X6 Skinner.** Gjelder rammen uansett montering. Topp- og bunnskinne går hele rammen; over 5000 skjøtes de i like stykker. Skjøten er 2 × 609 per
  skjøt (tres inn, krever plass i enden), eller 4 × 604 i sporet når begge ender er holdt av en vegg, en ramme på vegg
  eller en 92LTX, så profilen ikke kan tres. Stående 43TX i hver fri ende, 617 i hvert hjørne. En ramme på
  systemvegg settes sammen før den henges opp, så den skjøtes med 609, unntatt når den står mot en 92LTX eller 194 i
  begge ender.
  *Bjørn 31.10.2026, skjøt 7.11.2026; også 8.11.2026 og 27.11.2026 · `RECIPES.textileFrame` · kode `src/calc/textile/free.ts`, `src/calc/textile/inFrame.ts` · test `src/calc/freeFrames.test.ts`, `src/calc/fabric.test.ts`*
- **X7 Hjørne.** To tekstilvegger som møtes ende mot ende i rett vinkel, kobles i hjørnet. Perfect-corner (92LTX,
  kappet 2526 for full høyde og like mye kortere når prosjektets tekstilhøyde `rules.textile.inFrame.wallH` er lavere, endelokk 7 mm under og over, ikke plukket) står der hjørnet er synlig utvendig (Bjørn
  12.12.2026): hver ramme har duk på siden som vender bort fra den andre (hjørnets utside), og den siden står ikke mot
  en vegg, og rammene er like høye. Da går duken sømløst rundt utsiden. Er hjørnet bare synlig innvendig, står en
  stolpe 194 (X23), som gir et sømløst innvendig hjørne mellom to rammer i 90°: rammer i et innvendig hjørne av
  systemvegger (utsiden står mot veggene), en frittstående vegg som går ut fra en ramme på vegg, eller ingen duk på
  utsiden («ingen duk», X20). Innsiden avgjør ikke: et lager med «ingen duk» inni og duk utenpå får 92LTX i hjørnet
  sitt. Ulik høyde gir også 194 (den tar da laveste høyde, den er bare et bindeledd der rammene møtes). En 92LTX lager
  hjørner, aldri en T: i en T eller et kryss står alltid en 194 (X23). Retningen respekteres: hjørnet er der to ender
  møtes, ikke der to vegger krysser.
  - *På systemvegger* kobles rammer i alle hjørner der de møtes: innvendig og utvendig hjørne, og på begge sider av en T
    i systemveggen (to innvendige hjørner), uansett høyde. Hjørnet kobles når hver ramme er tegnet helt til den andre
    veggens linje, på flater som danner samme hjørne. Rammene løper til der senterlinjene krysses. I et innvendig
    hjørne står 194-en der, inntil begge stolpeflatene, og hver ramme stopper mot stolpens flate (X23). Rundt et
    utvendig hjørne, med rammene på veggenes ytre flater, er hjørnet synlig utvendig, og rammene møtes i en 92LTX
    utenfor veggenes hjørne. Ingen 520 trengs i den enden (X2). En ramme alene i hjørnet stopper som før (X2). En
    frittstående vegg som møter en ramme på vegg ende mot ende, kobles etter samme regel.
  - En ramme med hjørneende er en kapplengde (X9).
  - Skinnene stopper der 92LTX-ens ben slutter: benet regnes fra ytterhjørnet, en halv rammedybde utenfor senterlinjen
    (37 mm fra hjørnepunktet med dagens mål). Duken på utsiden av hjørnet er en halv rammedybde lengre og på innsiden
    like mye kortere per hjørne. Målene regnes av profilene, aldri som faste tall.
  - En strek i forlengelsen blir samme vegg. 43TX er gjæret i rammens hjørner; mot en 92LTX er
    enden butt; en skinneskjøt er gjæret (X9, Bjørn 27.11.2026). Plukklisten på arbeidsordren sier hvilke lengder som har butte ender.
  *Bjørn 31.10.2026, 6.11.2026, 8.11.2026, 21.11.2026, 8.12.2026 og 12.12.2026; også 28.11.2026 og 13.12.2026 · `RECIPES.textileFrame` · kode `src/domain/textile/corners.ts`, `src/domain/textile/posts.ts` (`cornerReason`), `src/domain/textile/mounts.ts` (`coupleCorners`), `src/calc/textile/free.ts` · test `src/calc/freeFrames.test.ts`, `src/calc/textile/corners.test.ts`, `src/calc/textile/posts.test.ts`*
- **X8 Føtter og stag.** Fotplate 740 under bunnskinnen etter S3 og S4; en 92LTX teller som støtte. Stagene er rammens
  egne (som X2) og står uavhengig av føttene: en fotplate har ikke stag.
  En fot i en fri ende står i flukt med rammeenden (200 mm inn for 740), resten jevnt fordelt. Under 1 m: én 730 midt på.
  «1 m» er standard 1 m-rammen, 960 (1000 − side − luft, X9; følger Regler på Kostgrunnlag): den får to 740 (Bjørn 29.11.2026). Ut fra en 92LTX
  gjelder S4 som før, målt til hjørnets senter.
  Ett stag 150 mm (100–200) fra hver side av en skinneskjøt, så det virker som rammeside når lange motiver monteres i
  seksjoner. Ellers jevnt fordelt, så ingen stående (rammeende, 92LTX, stag) står mer enn 3000 fra hverandre (Bjørn 28.11.2026: «hver 2 m» er en gammel regel).
  En fotplate hindrer at veggen velter (lengdene til hver side gir støtte sideveis); et stag hindrer at rammens frie
  spenn kollapser innover. De to er urelatert, så en fot midt under rammen får ikke stag (Bjørn 29.11.2026).
  *Bjørn 1.11.2026, 3.11.2026, 7.11.2026 og 29.11.2026; også 28.11.2026, 6.12.2026 og 16.12.2026 · `rules.textile.inFrame.stag`, `RECIPES.textileFrame.spliceBrace` · `RECIPES.textileFrame.feet.support` (`slack`) · kode `src/calc/textile/free.ts`, `src/foga/supports.ts` · test `src/calc/freeFrames.test.ts`*

- **X9 Standardlengder.** Standard tekstilvegger på Flex følger Flex-systemets standarder (Bjørn 29.11.2026): 43TX er
  40 mm som 94 og 92, så hvert c/c-trinn på 500 gir tre lengder. **Inne i et spenn**: c/c − side − luft (sentrert i spennet, X2; 40 med dagens 20 + 20,
  som Flex). Luften er 20 (Bjørn 16.12.2026: 5 mm mer luft mot Flex-stolpen på hver side er et enkelt kompromiss for
  mindre kapp og svinn), så en ende ved en stolpe, en fri ende og en ende mot en 194 står alle 20 inn, og samme lengder
  dekker alle tre (simulert på 220 stander: 69 % av rammene i hele meter c/c − 40, 94 % med seriene under).
  **Innerhjørne**: c/c − 80, rammen mellom to 194 i et innvendig hjørne (X23), 40 kortere (`innerCornerGap`: halv
  luft og side, halv stolpe og halv profil, og 194-ens rekkevidde).
  **Bruttomål**: c/c + én profil, som en Flex-vegg (1000 c/c er 1040 utvendig); det gjelder høyden (2540 for stendere,
  3040–4540 for høye rammer, X14) og en enkeltramme utenpå én enkelt vegg. Med dagens mål blir det 460, 960 … 4960,
  540, 1040 … 4540 og 420, 920 … 4920, alle halvmetere (Bjørn 16.12.2026: så Fin aldri gir kapp), høyst `maxRail`. Lengdene avledes av c/c, profilen og fratrekket (`standardLengths`,
  `textileFrameOf` med side, luft og profil fra Regler på Kostgrunnlag: settes luften til 15, blir 1 m-rammen 965, også
  den frittstående pennen tegner og 1 m-grensen i X8; Bjørn 29.11.2026: reglene skal aldri si to ting), skrives aldri
  inn som liste, og brukes også som skinnestykker. Enkeltrammen utenpå én vegg tegnes etter X19: en strek forbi en fri ende står brutto uten Fin. Standardlengder ligger på lager, plukkes bare og er leid ut per løpemeter som i dag
  (kostregel 1, ingen egen pris for en hel lengde). Alle andre lengder kappes til jobben og koster mer (kostregel 2):
  materialet per meter med svinn og gjenbruk, i DG-gruppen for salg fordi biten stort sett brukes opp, kappetiden per
  kapp, og et fast kapptillegg per kappet ramme for å bestille, kappe, gjære og merke den (Bjørn 27.11.2026: gir
  insentivet til standardlengder; 30 min i forhåndsmontering er plassholder). Prisen per tekstilstørrelse stiger, uten egen linje på tilbudet, og «Slik er det regnet» viser kappet. En skinne
  over 5 m skjøtes som nærmeste standardlengde og én skjøtebit, gjæret motsatt så den skjøtes på den ferdig gjærede
  lengden (Bjørn 27.11.2026). En skjøtebit med en standardlengdes mål plukkes og kappes ikke (Bjørn 16.12.2026). Går
  skinnen opp i to standardlengder, velges de (5960 = 4920 + 1040, `splitRail`); ellers er standardlengden den lengste
  som lar skjøtebiten være minst 50 mm uten gjæringene (`minSplice`, Bjørn 27.11.2026). Skjøten er gjæret, så
  standardlengder kan brukes i en skjøtt skinne; bare enden mot en 92LTX er butt. En skjøtebit for kort for 609 skjøtes med 604, én på hver side i de
  utvendige kanalene (`splice.threadMin`, 300 mm er plassholder). Lengre enn ett slikt par: like par, standard og
  skjøtebit annenhver. Skjøten og stagene ved den (X8) følger. Rammer på
  systemvegg bruker standardlengdene (X2). Tekstilpennen tegner i standardlengder (Bjørn 28.11.2026): uten Fin i hele
  meter c/c. En frittstående ramme lagres som streken, og kalkylen bygger rammen på den (Bjørn 29.11.2026: den mest
  robuste løsningen, så strøk tegnet videre fra hverandre kobles i hjørnet, X7). En fri ende står halve
  sidetrekket og luften inn (20 mm), så 1 m blir 960 og 2 m 1960 uansett hvilken vei den ble tegnet, som en ramme som
  fyller 1 m av en vegg. En ende i et 92LTX-hjørne går til hjørnepunktet, butt mot 92LTX, og rammen er da kapp. En ende mot en systemvegg eller en ramme på den stopper som i X11. Bredden bygges i
  −40-serien og høyden i +40-serien (Bjørn 29.11.2026: 1 m-rammen i bredde og 2040 i høyde er det vanligste), så ingen
  velger når de tegner. Planen viser målet som er tegnet (2000); det bygde står på arbeidsordren og i pillen. Fradraget
  leses av Regler på Kostgrunnlag, så en endret side eller luft flytter frie ender også. Pennen har tre trinn (Bjørn 29.11.2026), og grepene i endene
  følger de samme (`TextileStep` i `domain/textile/limits.ts`):
  - **Uten noe:** hele meter, som over.
  - **Fin** (Shift): standardlengdene, c/c − 40, c/c + 40 og c/c − 80 (460, 540, 960, 1040 …), så lageret gjenbrukes uten
    kapp, på samme måte som 250-modulene på systemveggen. Frittstående går streken i 500-steg og bygges i −40-serien (460, 960, 1460 …). På
    vegg står endene på standens 500-nett, prikkene pennen viser (Bjørn 29.11.2026), så en ende kan stå midt i et felt
    (inne i et felt c/c − 40: også en ende på 500-nettet står 20 inn). Står veggen på 250, går Fin ett steg inn fra veggenden, 250 fra stolpen; et klikk på
    flaten fyller den fortsatt fra stolpe til stolpe. Forbi en
    fri veggende blir rammen standardlengden nærmest, så langt den har plass (X19). Med Fin blir det aldri kapp. En 460
    midt i et felt holdes av én 520 (X19: under 1 m holder én veltesikring).
  Pennen tegner det den viser (Bjørn 29.11.2026): med Fin viser den en 500-modul og 500-prikkene og drar i 500-steg
  fra modulen, som Takdrager, så hver prikk den viser kan nås, og et drag mot et hjørne treffer det uansett hvor i
  modulen det ble trykket.
  Der streken langs en vegg ikke kan stå (X19: for få stolper, ikke plass), trekkes enden det tegnes mot tilbake i
  pennens egne steg til rammen kan stå, så forhåndsvisningen aldri forsvinner under et drag (Bjørn 29.11.2026,
  `longestMounted`), som frittstående (`longestFree`). Kan ingen del stå, vises grunnen.
  - **Fri** (Alt/Option): fri lengde i 10 mm fra 250 (den korteste rammen, så en lukket ramme med fire sider går) på
    250-nettet, på vegg og på fotplater, og den blir kapp. Draget starter på prikken nærmest trykket (ikke i ruten
    det ble trykket i), så det treffer hjørnet det siktes mot fra begge retninger. Frittstående bygges den med samme regel, 20 mm inn i hver
    fri ende. Andre lengder enn standard tas altså bevisst med Fri.
  Fin og Fri er aldri på samtidig. En tast som holdes, vinner over knappene. Fri vises bare på tekstilpennen og i
  pillen til en tekstilvegg, for bare tekstil kappes fritt. Det som ikke gjelder, skjules (Bjørn 29.11.2026), også Fin.
  Standardlengdene gjelder både bredde og høyde (Bjørn 29.11.2026). Høyden dras med høydegrepet (X14): hele meter fra
  2540, Fin i 500 på standardhøydene og Fri i 10 mm.
  Derfor sier appen fra (Bjørn 27.11.2026): målet under tegning og draging av en frittstående ramme sier «standard»
  eller «kapp», og pillen på en kappet ramme sier «kapp» og tilbyr nærmeste standardlengde på hver side, med hva det
  gjør med tilbudet. Ett trykk flytter den frie enden; enden som stopper mot en ramme på vegg (X11), står. Bare der
  rammen kan bli standard: én skinne, uten 92LTX-hjørne.
  Mot en 92LTX kappes skinnen fortsatt (X7), også på systemvegg, til den kanskje får egen standard (Bjørn 21.11.2026);
  hjørnet sparer samtidig to stendere. Standard høyde er 2540; rammer kan skjøtes til om lag 5 m høyde.
  *Bjørn 6.11.2026, 27.11.2026 og 29.11.2026; også 28.11.2026 og 16.12.2026 · `RECIPES.textileFrame.standard` (`standardLengths`), `ITEM.frameCutM`, `ITEM.frameCut`, `ITEM.frameCutSetup` · kode `src/foga/recipes.ts`, `src/calc/textile/common.ts`, `src/calc/textile/lines.ts`, `src/calc/textile/standard.ts`, `src/cost/items.ts`, `src/ui/editor/plan/pill/objects.tsx`, `src/domain/runDraw.ts`, `src/domain/textile/brush.ts`, `src/ui/editor/plan/pointer/run.ts`, `src/ui/editor/plan/grips.ts` · test `src/calc/freeFrames.test.ts`, `src/calc/textile/cutLengths.test.ts`, `src/domain/runDraw.test.ts`, `src/domain/textile/brush.test.ts`*

- **X10 Rammer overlapper aldri.** Det regelen hindrer, er at to rammer tar samme plass (F1). Hver ramme har et
  volum i plan: langs veggen rammens egen bredde (X2), ut fra veggen rammedybden fra stolpens flate (inntil stolpen,
  uten luft). I et koblet innvendig hjørne (X7) står 194 mellom rammene, og hver ramme stopper mot stolpens flate: de
  overlapper ikke; rundt et utvendig hjørne møtes de i en 92LTX utenfor veggene. To rammer på vegger i rett vinkel som ikke er tegnet inn i hjørnet (ikke koblet), ville tatt samme
  plass i et innvendig hjørne. Da blir rammen på den lengste veggen stående (like lange: den langs x, i planen bakveggen). Den
  andre beholder standardlengden (X9) og flyttes langs sin vegg bort fra hjørnet, akkurat så langt at volumene ikke
  lenger overlapper: den står da inntil den andre rammens flate. Flyttet er ikke et fast tall, det regnes av volumene
  (`placeFrames`), så det følger med hvis rammedybde, sidefradrag eller luft endres. Med dagens mål blir det 45 mm, og
  testen sjekker at rammene møtes uten overlapp, ikke tallet alene. Rammene etter den på samme side flyttes like mye
  så langt de ellers ville overlappet. Går det forbi veggens ende eller en åpning, er det innenfor toleransen. En
  flyttet ramme går forbi stolpen, så en takdrager som hviler der heves (T13). Vil ikke kunden ha det, kan rammemålet
  settes kortere i veggskuffen; da blir det en kapplengde (X9).
  *Bjørn 6.11.2026 og 21.11.2026 («det som skal unngås er overlapp av rammer»); også 8.12.2026 · `rules.textile.depth`, `rules.textile.inFrame` · kode `src/calc/textile/placement.ts` · test `src/calc/textile/placement.test.ts`*
- **X11 Frittstående mot ramme.** En frittstående tekstilvegg eller en tekstildør som er tegnet til midten av en ramme på
  systemvegg (en T), deler rammen i punktet (Bjørn 9.12.2026: en T deler alltid veggen som går gjennom). De to delene
  og det som møter dem kobles på en 194 der senterlinjene møtes (X23), og hver ramme ender mot stolpens side. Ingen
  ramme står utenpå en annen ramme: da blir rammens tekstilspor sperret (M7). Der det likevel er ønsket, kan T-en løses opp i hjørnepillen (X24): rammen
  blir hel igjen og veggen stopper mot rammens flate; «Koble» deler den igjen. Delt er standard. En T
  nærmere en rammeende enn den korteste rammen deler ikke rammen; der stopper veggen mot rammens flate (F1). Uten ramme stopper den mot stolpene. Er den tegnet til systemveggens linje
  der en ramme på samme flate har sin ende (rammens spenn ender på løpets linje, som når begge er tegnet på rutenettet),
  i rett vinkel og ut på rammens side, er det et hjørne: de kobles i en node der senterlinjene møtes, og der står en 194
  (X7, X23). Ingenting flyttes (Bjørn 8.12.2026: rutenettet er bare hjelpelinjer): løpet blir stående der det er tegnet,
  og byggelaget regner ut at rammen i løpet går forbi veggens linje til 194-ens flate, og at rammen på veggen går til
  den andre flaten. Det gjelder uansett hvilken som ble tegnet først. Skisser fra før 8.12.2026, der løpet ble flyttet
  inn på rammens ende, kobles også. Planen tegner hjørnet der rammens strek ender.
  *Bjørn 6.11.2026, 21.11.2026, 8.12.2026 og 9.12.2026; også 22.11.2026 · kode `src/domain/textile/tees.ts` (`splitFramesAtTees`), `src/domain/textile/mounts.ts` (`nodeEnds`), `src/domain/textile/posts.ts`, `src/calc/textile/ends.ts` (`endCuts`), `src/calc/textile/placement.ts`, `src/calc/textile/free.ts`, `src/domain/joints.ts` (`magnet`), `src/ui/editor/plan/layers/TextileLayer.tsx` · test `src/calc/textile/placement.test.ts`, `src/calc/textile/corners.test.ts`*
- **X12 Endegrep på tekstilvegg.** En valgt frittstående tekstilvegg har grep på hver ende som ikke er koblet til en
  annen tekstilvegg (hjørne eller T, 92LTX eller 194) eller er en dørkarm, også en ende inntil en systemvegg (den står bare der, M1), i Velg og med Tekstil-pennen, som innervegger (V13): hele meter, standardlengder med Shift eller Fin, fri lengde med Alt eller Fri (X9), kontrollert som når den tegnes, og
  grunnen vises når det ikke går. En ramme på systemvegg har grep på begge ender, også en ende i et koblet hjørne, i Velg
  og med Tekstil-pennen: den dras langs veggen i hele meter, med Shift eller Fin i 500-steg og standardlengder, med Alt eller Fri i 10 mm (X9), og stopper der X19 sier nei: ved åpninger, vegger som
  møter flaten, andre rammer og gangen. Forbi en fri ende står den brutto i hele meter, med Fin på nærmeste standardlengde og med Fri så langt den har plass. Dras enden inn i hjørnet der det står en ramme på den andre veggen, kobles de
  (X7: 194 i et innvendig hjørne, 92LTX rundt et utvendig); dras den ut, er enden fri igjen (X2). Begge leses av hvor endene står. «Fyll ledig vegg» fyller på samme
  måte helt inn i et slikt hjørne. En ramme fra «Fyll ledig vegg» vokser og krymper med det ledige spennet; slettes en
  ramme på samme linje, beholder de andre rammene der størrelsen de har og slutter å fylle, så de ikke vokser inn der
  igjen (Bjørn 16.12.2026: rammene som blir igjen inne i et bakrom tegnet over rammer på standveggen, slettes).
  *Bjørn 14.11.2026, 15.11.2026, 21.11.2026 og 16.12.2026; også 29.11.2026 · kode `src/domain/textile/free.ts`, `src/domain/textile/inFrame.ts` (`stretchFrame`), `src/domain/textile/edit.ts` (`removeTextile`), `src/ui/editor/plan/grips.ts` · test `src/domain/wallEnds.test.ts`, `src/calc/textile/corners.test.ts`, `src/ui/editor/bakromDelete.test.ts`*
- **X13 Av og på systemveggen.** Tekstilveggen er ett produkt uansett montering (X1). Montert på en systemvegg er den
  koblet til veggen, ikke et annet produkt (Bjørn 21.11.2026), så den tas av og settes på som andre koblinger:
  - *På:* dras en frittstående tekstilvegg parallelt med en systemvegg og kommer innenfor magneten (M4, 300 mm) av en
    flate den kan monteres på, tar magneten den, og planen sier «Slipp for å montere på veggen». Slippes den, monteres
    den på siden av veggen den står ved (rett på linjen: siden den kom fra), over det ledige spennet den dekker mest
    (X2, X4), som en strek langs veggen. Med Alt slipper den forbi magneten og kan stå fritt langs veggen
    (F2); bare rett på veggens linje monteres den da, for der kan den ikke stå fritt. Det samme gjelder en lukket
    side av en disk (K24): planen sier da «Slipp for å montere på disken».
  - *Løsne:* samme «Løsne» i pillen som tar vegger fra hverandre (M5) gjør den frittstående der den står, rett foran
    veggen så nær fotplatene tillater (F2), like lang. På en disk gjør «Løsne» den fri der den står, inntil disken
    (K24).
  - *Av:* dras en tekstilvegg på systemvegg ut forbi magneten på sin egen side, står den fritt på fotplater der den
    slippes, like lang; nærmere holder magneten den på veggen, og langs veggen flyttes den langs flaten.
  - Siden som vender ut beholder duk og motiv. Siden mot veggen huskes og kommer tilbake når den tas av igjen. En
    tekstilvegg i et koblet hjørne (M1) monteres ikke alene, bare med Løsne (M5). Høyden følger med av og på veggen (X18);
    på fotplater står den alltid på gulvet, så en ramme som står høyere på veggen settes ned, og en melding sier det.
  - *En gruppe:* frittstående tekstilvegger koblet i hjørner og T-er (92LTX eller 194, uten innervegger i gruppen) dras sammen. Ligger en
    av dem parallelt med en systemvegg innenfor magneten, tar magneten hele gruppen på tvers inn til veggflaten, og
    hver tekstilvegg som da står langs en vegg monteres der; inn i et hjørne av systemvegger monteres begge armene. En
    montert arm dekker spennet den står over: en fri ende på nærmeste stolpe, en ende i hjørnet på den andre armens
    linje, så hjørnet blir stående (X7). En arm som står ut i standen beholder lengden og møter rammen i enden (X11).
    Inn i en nisje (en U mellom to vegger): har en arm fortsatt en veggflate innenfor magneten, tas den inn på flaten
    som vender inn i nisjen, og tekstilveggene den møter i hjørnene blir like mye lengre eller kortere. Ryggen får da
    nisjens bredde og blir en kapplengde (X9). En tekstilvegg er et helt spenn; rutenettet er bare en hjelp til å
    treffe ender og hjørner når en tegner (Bjørn 22.11.2026).
    Er det ikke plass på veggen (X4), flyttes gruppen som før. Dras en tekstilvegg i et koblet hjørne, montert eller
    ikke, følger hele hjørnet med, alle tekstilveggene den er koblet til gjennom hjørnene, like langt, og hjørnene blir
    stående (Bjørn 21.11.2026: «også når en drar i en arm»). En ramme på vegg holder gruppen på veggen til draget går ut
    forbi magneten på dens egen side; innenfor flyttes gruppen bare langs veggen. Hver står der den havner: fritt på
    fotplater, eller fortsatt langs en vegg; er det ikke plass, blir den stående. En ramme som tas av, spenner det den
    gjorde på veggen, med den frie enden til stolpen spennet endte på. «Løsne» tar fortsatt bare den ene av (M5).
    Bjørn 21.11.2026 · kode `src/domain/textile/mount.ts`
    (`groupMountDrag`, `moveCornerGroup`, `unmountDrag`), `src/ui/editor/drag.ts`, `src/ui/editor/plan/pointer/textileOff.ts` · test `src/calc/textile/corners.test.ts`
  - *Lest av plasseringen:* en tekstilvegg er montert på en veggflate når streken står parallelt med veggen, med
    midtlinjen en halv stolpe pluss en halv ramme fra veggens linje (rammen står rett mot stolpen, X2; 40 mm med dagens
    mål), og innenfor veggens ender. Alle andre står på fotplater. De to kan ikke blandes: en frittstående kan ikke stå så
    nær en vegg (fotplatene, F2). Avstanden regnes av målene i reglene, aldri som et fast tall.
  Av og på veggen flyttes bare streken, og tekstilveggen beholder sin id. Flyttes eller endres en vegg (også et rom som
  flyttes), skrives rammene på den på nytt der veggen står nå, og den gamle streken går bort: en ramme blir aldri stående
  igjen som frittstående der veggen var, og hver tekstilvegg finnes én gang (Bjørn 22.11.2026). Skisser fra før filversjon 7, der en
  tekstilvegg på systemvegg hadde adresse på veggen, åpnes ikke (ingen bakoverkompatibilitet, Bjørn 21.11.2026).
  *Bjørn 20.11.2026 og 21.11.2026 · kode `src/domain/flexFaces.ts`, `src/domain/textile/mount.ts`, `src/domain/textile/mounts.ts`, `src/ui/editor/plan/pointer/freeMove.ts`, `src/ui/editor/plan/pointer/textileOff.ts`, `src/ui/editor/plan/pill/wall.tsx` · test `src/domain/flexFaces.test.ts`, `src/domain/textile/mount.test.ts`, `src/domain/textile/mounts.test.ts`, `src/calc/textile/corners.test.ts`*
- **X14 Høy tekstil.** En tekstilvegg på systemvegg er en egen enhet, ikke en del av veggen, og kan ha fri høyde,
  også over veggens topp, opp til høyeste tekstil (`rules.textile.maxHeight`, 5040: neste standardhøyde over 4540, så Fin når den, Bjørn 5.12.2026).
  Den hever ikke veggen av seg selv. Alle tekstilvegger står på gulvet, på vegg og på fotplater; høyden er fra gulvet
  til toppen (Bjørn 29.11.2026: en ramme som ikke står på gulv er aldri levert, «Fra gulv» er fjernet). Rammens deler regnes av høyden, så et annet tak trenger ingen kode. Veggrisset
  tegner rammen der den står, også over toppen. Standardhøydene følger Fogas CC uten justeringsfot: 2540, 3040,
  3540, 4040 og 4540 (X9); en ramme på 3040 mot en vegg hevet til 3080 står 40 under toppen. En stående 43TX lengre
  enn lengste stykke (5000) skjøtes som en skinne (X9), med 609 inni og ikke noe mer (stagene ved en skinneskjøt
  gjelder skinnene). En 92LTX i et høyt hjørne har lengdene til 43TX minus endelokkene og skjøtes butt mot butt (X7).
  Når rammen når over høydegrensen, går montering og demontering med lift (kostregel 6, `CalcLine.top`), både rammen og duken
  på den: duken er det meste av arbeidet der oppe (17.12.2026).
  *Høydegrepet* (Bjørn 29.11.2026, med Disker og podier som mønster): en valgt tekstilvegg, på vegg og på fotplater, har
  et grep med høyden på midten av toppen, i skuffens tegning og i 3D. Det dras opp og ned alltid i 500 på
  standardhøydene (2540, 3040, 3540 … 5040, Bjørn 5.12.2026), og med Fri eller Alt i 10 mm,
  alltid mellom laveste ramme og høyeste tekstil. En ramme i et 92LTX-hjørne tar med seg rammene den er koblet til,
  så hjørnet holder (X7: bare like høyder kobles). Endringen vises mens det dras. I skuffens tegning står gulvet stille
  mens det dras, og tegningen følger høyden etter skuffenes felles zoomregel (se [pille-og-skuff.md](pille-og-skuff.md)); i 3D står høyden ved grepet mens det dras. Endegrepene i skuffens tegning er planens
  (X12), så tegningen stopper der planen gjør (X19). Grepene vises bare på det som er valgt, så å trykke og dra i selve
  tingen er alltid et flytt. Ett grepssystem for alt som tegnes (`ui/editor/plan/heightGrips.ts`), også disker og podier
  (K18) og systemvegg (V19).
  Standardhøydene (2540 til 4540, lest av reglene) er hurtigvalg i tekstilpennens pille (Bjørn 29.11.2026). Pennen
  tegner i høyden som er valgt, og husker den, også når Print eller Dekal har vært i hånden. En valgt tekstilvegg får
  høyden med grepet eller i skuffen; pillen dens er full nok fra før.
  Når over veggens topp (2540, eller toppen til en hevet vegg), holder ikke stolpene den der oppe: den henger i vaier
  fra taket, fordelt langs rammen etter fotplateregelen (S3), festet med en
  gjennomgående øyebolt i rammens toppskinne (plassholder uten art.nr). Vaierne står på samme linje 4300 som vaierne
  på hevet vegg (S9), alltid utstillerens. Står rammen innenfor en hevet vegg, holder veggen den; senkes veggen igjen,
  får rammen vaierne tilbake. Vaierne vises som på hevet vegg: sirkel med kryss i planen og over rammens toppskinne i
  veggrisset, og som en V i 3D. Det samme gjelder på fotplater (X18): over 2540 står en vaier der fotplateregelen
  setter en fotplate, og fotplatene står som før.
  *Koblinger er støtte* (Bjørn 16.12.2026, som S9 for Flex): det er ikke profilen som støtter, men at to rammer er
  koblet sammen til et hjørne eller en T og holder hverandre langs bena. Hver kobling teller derfor som støtte i
  fotplateregelen, også for vaieren: en 92LTX, en 194 (hjørne, T eller dørkarm) og en rammeende koblet mot en annen
  rammes side uten duk (M7, som karm i et bakrom). En ramme som er holdt slik i begge ender, får verken fotplate eller
  vaier, uansett høyden på den den er koblet til. En ramme som bare står mot en annen (løst opp, X24) er ikke koblet og
  teller ikke. 92LTX-hjørnet har ingen egen vaier lenger (erstatter Bjørn 28.11.2026).
  *Bjørn 28.11.2026, 29.11.2026 og 16.12.2026; også 5.12.2026 · `rules.textile.maxHeight`, `RECIPES.textileFrame.standard`, `RECIPES.textileFrame.wire`, `ITEM.textileWire` · kode `src/domain/textile/limits.ts` (`textileHeightStep`), `src/ui/editor/plan/heightGrips.ts`, `src/ui/editor/plan/elevationGrips.tsx`, `src/ui/editor/scene3d/grips.ts`, `src/calc/textile/free.ts`, `src/calc/textile/production.ts`, `src/calc/lines/feet.ts`, `src/calc/bom/engine.ts`, `src/calc/textile/common.ts`, `src/calc/textile/lines.ts`, `src/domain/textile/inFrame.ts`, `src/domain/decor.ts`, `src/calc/textile/production.ts`, `src/ui/editor/plan/wallDrawer/WallElevation.tsx` · test `src/domain/decor.test.ts`, `src/calc/textile/tallFrame.test.ts`, `src/ui/editor/bakromRaise.test.ts`, `src/domain/textile/doorHeight.test.ts`, `src/ui/editor/plan/heightGrips.test.ts`, `src/test/examples.test.ts`*
- **X15 Forslag om å heve veggen.** Når en ramme på vegg over veggens topp, tilbyr pillen og skuffen (ved Høyde) å heve veggen til laveste
  høyde i V19 som tar rammen inn («Hev veggen til 3080»), med hva det gjør med tilbudet. Høyeste tekstil (5040) får
  høyeste hevede vegg (5030) og står 10 over toppen (Bjørn 5.12.2026). Ett trykk hever hele veggen
  (også en romside, V18) og lar rammen stå som den er; angre tar det tilbake. Mot en nabo (N1) skjuler den hevede
  veggen rammens bakside, så siden mot naboen blir nøytral; godkjenningen trengs fortsatt. Viser rammen duken sin
  mot naboen, blir den hvit av seg selv (N1), så det tilbys ikke. Rammen hever aldri veggen av seg selv (X14).
  *Bjørn 27.11.2026 og 28.11.2026; også 5.12.2026 · kode `src/domain/raise.ts`, `src/ui/editor/plan/raiseOffer.ts`, `src/ui/editor/plan/pill/RaiseOffer.tsx`, `src/ui/editor/plan/TextileSettings.tsx` · test `src/domain/raise.test.ts`*
- **X16 Navn og mål på tilbudet.** En tekstilvegg er ett produkt uansett montering (X1), og den heter likt overalt.
  Alle tekstilvegger har én nummerserie, T1, T2 … i tegnerekkefølge, på vegg og på fotplater; sidene til en på
  fotplater heter T3A og T3B. F er dekor på hel plate. Målet på tilbudet er den synlige flaten, slik selger og kunde
  forstår produktet: duken uten bleed, rammens mål med hjørnetillegget (X7). På vegg er det én flate; på fotplater to.
  Har de to sidene ulik bredde (en frittstående i et 92LTX-hjørne, for eksempel 1940 og 1980), står rammen som én
  linje på tilbudet, «Tekstilvegg 1940/1980 × 2540 mm», med «Per ramme: side A … · side B …» under, så den ikke leses
  som to rammer. Tilbudets forutsetninger har ett punkt om tekstilvegger, med monteringen per størrelse, og
  nøkkeltallene teller rammer i stk for begge monteringer.
  *Bjørn 28.11.2026; også 7.11.2026, 16.12.2026 og 17.12.2026 · kode `src/calc/textile/free.ts` (`textilePos`), `src/calc/textile/lines.ts` (`sizeOf`, `frameSizes`), `src/ui/pages/quote/QuotePage.tsx` · test `src/calc/textile/quoteSize.test.ts`, `src/calc/freeFrames.test.ts`*
- **X17 Korteste tekstilvegg.** Hvor kort en tekstilvegg kan være, følger byggesystemet og ikke hvor den står: én grense
  for alle, på vegg og på fotplater, 0,25 m ramme (`rules.textile.minLength`). På vegg tegnes rammen i et spenn med
  sidefradrag og luft (X2), så spennet er 30 mm lengre med dagens mål; det regnes av reglene. Laveste ramme er 0,29 m
  (`rules.textile.minHeight`), som den laveste disken, så tekstilen følger byggesystemet (Bjørn 5.12.2026, K24).
  *Bjørn 28.11.2026, 5.12.2026 · `rules.textile.minLength`, `rules.textile.minHeight` · kode `src/domain/textile/limits.ts`, `src/rules/rules.ts` · test `src/domain/decor.test.ts`*
- **X18 Ett valg og én redigering.** Tekstilveggen er ett produkt uavhengig av hvor og hvordan den står (X1, Bjørn
  28.11.2026): den velges, endres og fjernes på samme måte, med samme kode. Bare hvordan den støttes og monteres er
  ulikt (520 og vaier på vegg, føtter og vaier på fotplater). Et valg er tekstilveggen selv, og den forblir valgt når
  den tas av eller settes på en vegg; hvor den står leses av plasseringen (X13). 43TX har alltid to sider, A og B;
  plasseringen avgjør hvilke som er synlige: begge på fotplater, siden ut fra veggen når den er montert. Lengde er
  rammens lengde fra ende til ende for alle, slik kalkylen bygger den (inn ved 194, stoppet mot ramme på vegg, X11,
  X23), fordi rammemålet styrer all dekor (Bjørn 16.12.2026); en lengde som skrives inn gjelder rammen. På vegg vokser den i spennet sitt (X2, X4), på fotplater fra enden den
  startet i (F2). Høyden er fri innenfor de samme grensene (X14, X17); på fotplater står den alltid på gulvet.
  Én pille og én skuff: pillen heter «Tekstilvegg» med posisjon og synlig mål (X16), motiv på siden som vises og
  standardlengdene til en kappet ramme (X9), på vegg og på fotplater. Bare det monteringen gir, kommer i tillegg: på
  vegg bytte til veggen, «Fyll ledig vegg», hjørnene (M5), «Hev veggen» (X15) og «Løsne» fra veggen; på fotplater
  Roter og «Løsne», som løser alle koblingene den har (M5, X24). Skuffen har de samme innstillingene, Lengde, Høyde og duk på siden som vises, og
  det pillen gjør (Bjørn 28.11.2026, som prinsipp): «Hev veggen» ved Høyde, og i foten
  hjørnene og «Løsne» på vegg, Roter og «Løsne» på fotplater (`TextileActions`). Standardlengdene står bare i pillen,
  for plassens skyld; skuffen har Lengde. En ramme på vegg vises i veggens skuff, sammen med veggen den henger på.
  Høyden følger rammen av og på veggen (X13), og en høy ramme på fotplater bygges som på vegg: skjøtte stendere,
  lift og vaier (X14). Nabogodkjenningen (N1) gjelder den også, med siden mot naboen (hvit duk er nøytral).
  *Bjørn 28.11.2026; også 29.11.2026 · kode `src/domain/textile/edit.ts`, `src/ui/editor/plan/selection.ts`, `src/ui/editor/plan/pointer/decor.ts`, `src/ui/editor/plan/pill/textile.tsx`, `src/ui/editor/plan/TextileSettings.tsx`, `src/ui/editor/plan/TextileActions.tsx`, `src/ui/editor/plan/FreeTextileDrawer.tsx`, `src/domain/textile/mount.ts`, `src/domain/neighbour.ts` · test `src/domain/textile/edit.test.ts`, `src/ui/editor/plan/selection.test.ts`, `src/calc/textile/tallFrame.test.ts`, `src/domain/neighbour.test.ts`*
- **X19 Ramme på vegg er en kobling.** En tekstilramme står på en systemvegg når tre ting holder, og bare da (Bjørn
  29.11.2026). Ingen posisjon er en egen type: inne i spennet og brutto er to utfall av samme regel.
  1. *Ligger inntil.* Parallell med flaten, senterlinjen en halv stolpe og en halv ramme fra veggens linje (X2, X13).
  2. *Har plass.* Rammens volum kolliderer ikke med noe: en åpning (X4), en vegg som møter flaten (dens stolpe står
     der), en vegg eller ramme på tvers av veien forbi enden, eller en annen ramme på samme flate. Unntaket er
     hjørnet (X7): står det en ramme rett rundt hjørnet, kobles de der (194 eller 92LTX). En ramme kan gå forbi en fri veggende; det
     som stopper den, er gangsonen og standgrensen, med samme toleranse som Flex-veggen selv (en halv stolpe, 20 mm
     utenfor standarealet).
  3. *Kan festes.* Rammen holdes av det som finnes langs den, etter én støtteregel (fotplateregelen, S3, S4, X8):
     en stolpe den når over eller inntil flaten på (520 eller plassholder), en 92LTX eller 194 i et koblet hjørne, og ellers en fotplate. Minst to støtter, ingen mer enn
     3 m fra hverandre. Under 1 m (under 960, X9) holder én: rammen står på gulvet, og 520 sikrer mot velt som en
     fotplate gjør (Bjørn 29.11.2026: «det holder med en veltesikring under 1 m», `supportsNeeded`). Når rammen går forbi en fri veggende, regnes den delen som en fri ende ut fra den ytterste
     stolpen: opp til 1 m står den selv (S4), lenger ut får den fotplate i flukt med rammeenden og ellers jevnt fordelt,
     740/730 etter X8 (Bjørn 29.11.2026: det skal gi fot, ikke stoppe streken). Fotplaten må stå klar av
     justeringsfoten på veggens endestolpe (F2); er det ikke plass, kan rammen ikke stå der. Når rammen bare når over
     én stolpe og er 1 m eller lengre, får den en fotplate i den frie enden der det er plass. Bak rammen forbi veggen er det ingen duk;
     baksiden er rammen. Vaier over 2540 følger samme regel (X14). 520 er et vinkelbeslag fra undersiden
     av en liggende 43TX til en stående 94 rammen når over, og brukes der ingen stående 43TX dekker stolpens midtkanal.
     520 kan bare monteres der rammen går så langt forbi stolpen at hele kanalen er fri: den stående 43TX
     minst 25 mm forbi c/c med stolpen (Bjørn 16.12.2026: hans anslag til det er skissert, `wall.fixing.shift`). Der den ikke er det, står en uspesifisert
     plassholderkobling uten pris til en løsning er valgt: brutto (den stående 43TX ligger utenpå 94) og en
     standardlengde inntil stolpens flate (960 i et 1000-spenn), så endestolpene til en ramme i spennet har alltid
     plassholder og 520 sitter på stolpene inne i rammen. Finnes ikke nok festepunkter, kan rammen ikke stå der, og grunnen vises.
  Standardposisjonene for en rammeende utledes av stolpen: *inne i spennet* er rammen c/c − 40, *brutto* er den i flukt
  med stolpens ytterside i en fri ende, c/c + 40 (X9). Uten Fin står en strek eller et grep forbi en fri ende brutto;
  med Fin så langt rammen har plass. Alle mål regnes av profilene og reglene, aldri som faste tall. En rammeende som
  stopper mot en stolpe eller på standens 500-nett (Fin) står side/2 + luft/2 inn fra stolpesenteret etter prosjektets regler; en ende som ikke gjør det
  (brutto, kapp, forbi veggenden) står der den er tegnet. Endres side eller luft under Regler på Kostgrunnlag, flytter
  alle endene ved en stolpe seg, i planen, 3D, plukklisten og tilbudet likt (`asBuilt`, Bjørn 29.11.2026).
  *Bjørn 29.11.2026; også 16.12.2026 · `RECIPES.textileFrame.wall` (`placeholder`), `ITEM.wallFixingTbd`, `RECIPES.textileFrame.feet` · kode `src/domain/textile/fixings.ts` (`frameHold`), `src/domain/textile/inFrame.ts`, `src/domain/textile/brush.ts`, `src/domain/textile/mounts.ts`, `src/domain/decor.ts`, `src/calc/textile/production.ts`, `src/ui/editor/scene3d/build/textile.ts`, `src/ui/editor/plan/layers/TextileLayer.tsx`, `src/domain/textile/asBuilt.ts` · test `src/domain/textile/fixings.test.ts`, `src/domain/textile/asBuilt.test.ts`, `src/calc/textile/corners.test.ts`, `src/domain/textile/mounts.test.ts`*
- **X20 Side uten duk.** Hver side av en tekstilramme er trykt, hvit, kundens egen eller uten duk, på vegg, på
  fotplater og på disk. Et lager har som regel duk bare utvendig; begge sider brukes der rommet skal se ferdig ut inne,
  for eksempel et møterom (Bjørn 6.12.2026). Uten duk på begge sider står rammen alene («kun ramme»). Rammen og alt den
  står på regnes som før; en side uten duk har ingen duklinje i kalkylen, ingen trykkfil, ingen rad på arbeidsordren og
  teller ikke i dukarealet. I veggrisset og 3D står rammen åpen der. Mot en nabo får en side uten duk ikke duk av seg selv (Bjørn 16.12.2026):
  den er ikke nøytral, og hintet ber om nøytral side, så brukeren velger hvit duk eller å heve veggen (N1). Hvit duk
  der ville ellers gitt duk mot en dør og dermed egen 194 (M7).
  *Bjørn 6.12.2026; også 16.12.2026 · kode `src/domain/textile/fill.ts` (`hasFabric`, `madeFabric`), `src/calc/textile/production.ts`, `src/ui/editor/plan/drawerParts.tsx` · test `src/calc/calc.test.ts`*
- **X21 Tekstildør.** En dør kan stå i en frittstående tekstilvegg, alt i 43TX (Bjørn 6.12.2026, målt på hans lager på
  1 × 1). Veggen deles ved døren i to tekstilvegger, én på hver side, og endene deres mot døren er karmene. Mellom
  dem står en åpning på 960, en dørmodul på 1000 c/c mellom de tegnede punktene som Flex-døra mellom stolpesentre
  (Bjørn 6.12.2026): karmens endestolpe står sentrert på det tegnede punktet, så åpningen begynner en halv profil
  (20 mm) forbi det, i linje som i hjørne. Dørbladet, en 43TX-ramme på
  950 × 2090 (fast bredde), med 5 mm luft mot karmen på hver side og 20 mm over gulvet, og over det overstykket, en
  43TX-ramme 960 bred fra 2120 (10 mm over bladet) til veggens topp. Bladet henger i to hengsler 400 (876 400 22) på karmens stående 43TX, 150 mm inn fra topp og bunn. Overstykket
  boltes i hver ende med to gjennomgående bolter i forborrede hull, hver i en 505 (876 505 22) skjøvet inn i karmens
  motstående kanal (boltens art.nr er en plassholder). Karmrammen går en halv profil forbi det tegnede punktet (ikke
  20 mm inn som en fri ende), så den flukter med blad og overstykke; har karmen ingen vegg som møter, får den fotplate etter X8, og
  bladet går over den. Hver side må være minst den korteste tekstilveggen (X17), og veggen minst 2540 høy, så
  overstykket har noe å boltes i. Døren er
  en egen seksjon med egen dekor på blad og overstykke (Bjørn 8.12.2026): når den settes i en vegg, tar den veggens
  sider med seg (en side uten duk, X20, er uten duk der også), og siden endres så for seg. Duken settes for hele døren
  på én side (blad og overstykke likt), eller for bladet eller overstykket alene (Bjørn 16.12.2026, som flatene på en
  Flex-dør); overstykket lagrer sin egen duk bare der den er ulik bladets (`TextileDoor.header`). Hver ramme har sin trykkfil
  (TD1dA, TD1oA …). **Høyde** (Bjørn 16.12.2026): dørseksjonen har egen høyde som enhver side, og heves uavhengig av
  veggene ved siden av. Den tar høyden til veggen den settes i (eller går ut fra), og står den alene, høyden som er valgt
  i Fabric-pennen; flyttes den, beholder den sin. Laveste er standardsettet (2540), høyeste som tekstil (X14), i skuffen
  (Høyde) og med høydegrepet på toppen i risset og i 3D, i 500 på standardhøydene og 10 mm med Fri; i 3D står
  flyttegrepet øverst i åpningen, under overstykket, så de to grepene aldri er samme punkt. Overstykket
  vokser med høyden og boltes i karmene som på 2540; over en lavere karm spenner det fritt, og over standardtoppen
  henger det i vaier etter fotplateregelen langs overstykket (X14), slik overstykket på en Flex-dør i en hevet vegg: en
  karm koblet i et hjørne (eller en Flex-stolpe) er støtte, en karm i linje holder ikke sideveis (én vaier midt på
  overstykket når begge står i linje), og en dør alene får vaier i stedet for fotplatene under sine egne 194.
  Høyere enn standard gjelder også nabogodkjenning (N1), takdrager (T19) og lift som for en tekstilvegg. De to veggene flyttes som én gruppe
  gjennom døren (M2), og døren følger med; en vegg som strekkes bort fra døren, tar den med seg når ingen annen vegg
  ender i punktet. Ingenting kan stå i åpningen, og karmendene har ikke endegrep. Tekstildør-pennen i Fabric (tast T, Bjørn 6.12.2026) setter døren i en frittstående tekstilvegg
  der den trykkes: dørmodulens start i hele meter, 250 med Fin og 10 mm med Fri. Pennen finner veggen eller åpningen
  innen 40 cm, som Flex-døra finner sin modul. Som en Flex-dør (D-regler, «sikte før
  slipp») dras pekeren ut før slipp: bladet slår mot siden pekeren er på og henger i karmen på halvdelen den er i;
  nærmere linjen enn 0,15 m gir standard (side A, første karm). Forhåndsvisningen viser døra fra pekeren er over veggen
  til slipp. Sikte, slagområde og tegning i planen er felles med Flex-døra (én dør-kloss, Bjørn 6.12.2026):
  bare lagring, deler, 3D og kalkyle er tekstildørens egne. Et klikk på døren i Velg, i planen eller i 3D, velger den
  på siden det ble klikket (Bjørn 16.12.2026). Pillen er bygget som tekstilveggens: «Tekstildør · TD1 · i tekstilvegg
  (eller rommets navn, eller frittstående) · side A», motivet på den siden for hele døren, «Snu slag» og «Snu hengsel»
  som Flex-døra, Roter (M6: med veggens gruppe, alene 90° om midten), Detaljer og Delete, som gjør åpningen om til
  tekstilvegg igjen. Skuffen (én for dør og overstykke) har tekstilveggskuffens oppsett: Høyde, mål og standardsett, Slag
  (inn i eller ut av rommet, eller retningen), Duk på siden som vises, Side A/B og Roter, og døren sett forfra med
  karmer (hver i sin høyde), hengsler, blad, overstykke, vaier og egne 194 på fotplate. Et klikk på bladet eller overstykket i tegningen velger
  den flaten, så duken gjelder bare den; «Hele døren» gir begge samme duk igjen. Slagflaten følger D7 som Flex-døra (åpningens bredde og 1 m
  ut fra veggen): snu slag skjules når den andre siden ikke er fri, en plassering der ingen side er fri blir avvist, og
  en endring som stenger slaget snur døren, eller nektes om begge sider stenges.
  **I hjørne** (Bjørn 6.12.2026): en karm kan også være en tekstilvegg som møter dørens linje i et hjørne, med
  hjørnepunktet som tegnet punkt. Trykkes pennen nærmere et
  hjørne (92LTX eller 194) eller en systemveggs linje enn en halv dør, settes døren inntil, og biten av veggen mellom
  går bort; en vegg som er nøyaktig én dørmodul mellom to hjørner (et 1 × 1-lager), blir hele døren. Døren vinner
  (Bjørn 9.12.2026): i et lager i standhjørnet med duk på standveggene står dørens egen 194 mot veggen der rammen på
  veggen endte, og rammen på veggen kortes til 194-ens flate (se «194 mot veggen»). En ramme på systemvegg (eller på
  disk) er aldri selv karm, og ingen del av døren kan stå midt i den. En vegg kortere enn dørmodulen inn mot et hjørne
  avvises. **I en åpning** (Bjørn 6.12.2026): pennen treffer
  også en åpen side mellom to tekstilvegg-ender, i linje eller i hjørne, på minst én dørmodul (1000 mellom de tegnede
  punktene), så tre vegger tegnet rundt en 1 × 1 lukkes med døren. Er åpningen lengre, settes døren inntil enden
  nærmest der pennen trykkes, og resten fylles med tekstilvegg: veggen i linje forlenges fram til døren, eller en ny
  vegg står mellom døren og hjørnet. En rest kortere enn den korteste tekstilveggen (X17) gir ingen dør der, og
  ingenting kan stå i åpningen. Den andre enden kan også være midt på en frittstående tekstilvegg (en T, Bjørn
  12.12.2026): veggen som går gjennom deles der med en 194 som karm, akkurat som når en vegg tegnes der først og døren
  settes i den. Det gjelder i åpningen, ut fra en fri ende og på åpent gulv; en dør kobler som en veggmodul. I linje kobles døren rett på veggen som møter: dens
  endestolpe i 43TX er karmen, enten bladet henger der eller slår mot den (Bjørn 6.12.2026). En dør har
  alltid egne 194 som karm og erstatter dem bare der den møter et koblingspunkt den kan kobles på (M7, Bjørn
  13.12.2026 og 15.12.2026). I linje kobles døren i rammens endekanal, som aldri har duk, så rammeenden er alltid
  karm. I hjørne kobles den på siden av rammeendens profil som vender mot døren: uten duk der (X20, som innsiden av et
  bakrom) er rammeenden karm, overstykket med flat side og gjennomgående bolter i forborrede hull; med duk der står en
  194 som døren og veggen deler, og veggen ender mot stolpens flate (X23). Rammeenden er karm i begge tilfeller, så den
  har ikke endegrep (X12). **Mot Flex** (Bjørn
  6.12.2026): en Flex-stolpe kan være den andre karmen, hvor som helst den står (veggende, i T eller i linje med
  veggen), så lenge ingen vegg går fra den inn i åpningen; stolpen står sentrert på sitt punkt, så dørmodulen er 1000
  c/c der også. Alle kanaler i Flex og Fabric er i praksis like: bladet henger i hengsel 400 og overstykket boltes med
  505 i stolpens kanal, som mot en tekstilvegg. Det gjelder også arrangørens standvegger (bare kobling i kanal; kunden
  dekker sitt eget tilskudd). Er åpningen mot stolpen lengre enn én modul, står døren inntil stolpen og tekstilveggen
  fylles fram til den. På standkanten slår døren alltid inn på standen (D7: det er ikke gulv utenfor). En egen
  hengselstolpe får døren bare der den ikke kan kobles rett på en tekstilvegg (Bjørn 6.12.2026). En karm i hjørne
  holdes av overstykket og teller som et hjørne i fotplateregelen (X8), som et 92LTX; en karm i linje følger regelen
  som en fri ende. Tas døren bort, når
  veggen hjørnet igjen.
  Dør-pennen i Flex setter bare dører og forheng i systemvegger. Viskelæret tar døren bort, og åpningen fylles
  med tekstil igjen. Døren lagres for seg (`Variant.textileDoors`) med sine to tegnede punkter, og karmene leses av hva
  som står i punktene, som alle koblinger: en tekstilvegg som ender der i linje eller i hjørne, en 194, en Flex-stolpe
  eller en egen 194 (X23). Skisser fra filversjon 9, der døren sto på enden av en vegg, åpnes og gjøres om. I kalkylen er standardsettet til 2540 «Tekstildør med overstykke» (8050) med fast pris; med høyere
  overstykke er den ikke standard, og kostmotoren priser den (8051). Begge bærer kost for blad, overstykke, hengsler og
  bolter, og duken på dem står under dørens linje på tilbudet.
  *Bjørn 6.12.2026; også 8.12.2026, 9.12.2026, 12.12.2026, 13.12.2026 og 16.12.2026 · `RECIPES.textileDoor`, `system.textileDoor` · kode `src/domain/textile/door.ts`, `src/calc/textile/door.ts`, `src/calc/textile/lines.ts`, `src/calc/textile/placement.ts`, `src/ui/editor/scene3d/build/textile.ts`, `src/ui/editor/plan/layers/TextileLayer.tsx`, `src/ui/editor/plan/pointer/opening.ts`, `src/ui/editor/plan/quick/fabric.tsx`, `src/domain/doorPose.ts`, `src/domain/doors.ts`, `src/ui/editor/plan/pill/door.tsx`, `src/domain/textile/doorDecor.ts`, `src/ui/editor/plan/TextileDoorDrawer.tsx`, `src/ui/editor/plan/heightGrips.ts`, `src/calc/textile/production.ts`, `src/domain/neighbour.ts` · test `src/domain/textile/doorDecor.test.ts`, `src/domain/textile/doorHeight.test.ts`, `src/calc/textile/door.test.ts`, `src/calc/textile/cornerDoor.test.ts`, `src/ui/editor/fabricTool.test.ts`, `src/domain/textileDoorSwing.test.ts`, `src/ui/editor/plan/textileDoorPick.test.ts`*
- **X22 Rom av tekstilvegger.** Tekstilvegger og en tekstildør lukker et rom som systemvegger gjør (R1–R8, Bjørn
  6.12.2026 og 11.12.2026), også med systemvegger og standvegger som sider. Det som er eget for tekstil: når rommet blir
  til, settes duken på innsiden av veggene og døren til «ingen duk» (X20); grepene har også «Fri» (10 mm) i pillen;
  en side som står (standvegg, eller en vegg et annet rom har) tegnes som en frittstående tekstilvegg hjørne til hjørne
  der den havner, med siden mot rommet uten duk, og en ende inntil 40 mm fra en systemveggs linje går ut til den. Dras
  en tekstilside inn på linjen til en systemvegg eller en tekstilvegg, går rommets tekstilvegg bort og rommet lukker
  mot veggen igjen (R1, R4). En vegg som går videre forbi hjørnet følger R8 (Bjørn 12.12.2026: Flex og fabric
  oppfører seg likt, bare med ulike spenn mellom nodene), og et løst hjørne (X24) følger med. En side som er dels tekstil og dels
  systemvegg står. Rommet står i romlinjen på tilbudet med navn og areal.
  *Bjørn 6.12.2026 og 11.12.2026 · kode `src/domain/roomSides.ts`, `src/domain/rooms.ts`, `src/domain/roomGrips.ts` · test `src/domain/roomSides.test.ts`, `src/domain/rooms.test.ts`, `src/ui/editor/plan/roomGrip.test.ts`*
- **X23 Stolpe 194.** Der tekstilvegger møtes i et 90°-hjørne som bare er synlig innvendig, eller ikke kan få 92LTX
  (X7), står en stolpe 194 i stedet for 92LTX (Bjørn 6.12.2026, 8.12.2026 og 12.12.2026): som 94, 40 × 40 med en Flex-kanal på
  hver side, men med hel flat side, så 43TX ligger flatt mot den; et fireveis koblingspunkt. Den står sentrert på
  hjørnepunktet, like høy som den laveste rammen som ender der (Bjørn 8.12.2026), uten fot, og flukter med rammene: de
  står på fotplatenes tykkelse (5 mm), så stolpen står like høyt (Bjørn 6.12.2026); mellom rammer på systemvegger står
  den på gulvet som de. I et hjørne mellom rammer på systemvegger står den inntil begge stolpeflatene, og en ramme over
  veggens topp holdes der av stolpen (en kobling er støtte, X14), uten egen wire for stolpen. Den plukkes som enhet («Stolpe 194», 873 074 22). Hver ramme ender mot
  stolpens flate, en halv profil (20 mm) før punktet, med vanlig 43TX-stående og 617, og boltes til den med to
  gjennomgående bolter, hver i en 505 (som overstykket, X21). Stolpen teller som et hjørne i fotplateregelen (X8).
  Motoren velger profilen etter reglene (Bjørn 9.12.2026: 92LTX der X7 tillater det, ellers 194); pillen på
  hjørnepunktet sier hva som står der og hvorfor, og har bare bryteren «Løs opp» (X24).
  Er hjørnet en karm for en tekstildør, er det alltid 194: 92LTX har bare tekstilspor, ingen kanal (M7), så hengsler
  og overstykke har ingenting å feste i. Der står bladet i hengsel 400 og overstykket boltes i stolpens kanal, og dørmodulen er fortsatt
  1000 c/c mellom tegnede punkter. En 194 i en T eller i linje lagres på rammenes ender (`Textile.posts`), så den
  følger med når de flyttes. Merket gjelder bare i linje: der to ender møtes i hjørne, velger motoren alltid selv (X7),
  også når en ramme har tatt med seg merket fra en T (et rom flyttet ut av hjørnet, Bjørn 13.12.2026).
  **T og kryss** (Bjørn 6.12.2026: stolpen er et fireveis koblingspunkt): tegnes en tekstilvegg til midten av en annen,
  eller tvers over den, deles veggen som går gjennom i punktet, og alle endene der står mot en 194 (en 92LTX lager
  bare hjørner). Tre eller flere ender i ett punkt står alltid på en 194. Det gjelder også en ramme på systemvegg (X11).
  **Hel duk over T** (Bjørn 9.12.2026): deler en T en tosidig vegg, går duken på siden bort fra T-en hel over begge
  rammene og stolpen, så veggen ikke ser delt ut. Den monteres som vanlig; bare gummilisten som er sydd på duken klippes
  40 mm oppe og nede der duken krysser stolpen og ikke treffer noe spor. Det er én duk med én trykkfil og én størrelse
  i arbeidsordren (på den første rammens flate, «hel over stolpe 194 med T2B»); rammene er som før. På tilbudet står
  duken under tilbudslinjen til rammen som bærer den, som en egen side: «Hel duk: 3960 × 2540 mm hel over T1B og T2B»
  (Bjørn 17.12.2026: rammene er delt, duken er det ikke), aldri som en linje alene.
  Gjelder når dukene har samme fyll, motiv og høyde, og bare når grenen står på én side (ikke i et kryss). Ingen
  maksimal lengde: duker sys sammen til ønsket størrelse. Ligger flere T-er på samme side etter hverandre, går duken
  hel over alle.
  Stolpens kost deles likt på rammene som ender mot den. Tas veggen i T-en bort, blir de to i linje én
  vegg igjen, uten stolpe.
  **Egen hengselstolpe** (Bjørn 6.12.2026): har døren verken tekstilvegg eller Flex-stolpe som andre karm, står en 194
  der, på en fotplate 750 med søylen 795 i senterkanalen (som 94), like høy som veggen. Tekstildør-pennen finner da
  også åpent gulv ut fra en fri ende av en tekstilvegg som ingen annen vegg møter, i linje med veggen eller vinkelrett
  på den, når ingenting står i dørmodulen. Stolpen og fotplaten plukkes som enheter og bærer kost på dørens linje.
  Står punktet på en systemvegg midt i et felt, står den egne 194-en mot veggen (se «194 mot veggen»): en dør har
  alltid egne 194 som karmer, og bruker bare et koblingspunkt som finnes der fra før (Bjørn 13.12.2026). Møter døren en
  tekstilveggs ende i hjørne med duk på siden mot døren, står 194-en der og deles med veggen (X21, M7).
  **194 mot veggen** (Bjørn 8.12.2026, lager i hjørnet): tegnes døren fra en fri ende til en systemveggs linje, står
  den egne 194 med flaten mot veggen, 40 mm fra veggens linje, og dørmodulen er fortsatt 1000 c/c. Tegningen står der
  den ble tegnet, på rutenettet; byggelaget flytter det som bygges 40 mm tilbake fra veggen (Bjørn 8.12.2026: planen
  «Tekstilmotoren fra grunnen», steg 2): døren, og tekstilveggen som er den andre karmen. Står veggen i linje med døren,
  bygges den 40 mm lengre; står den i hjørne (en arm), bygges den flyttet ut, med hjørnet sitt og rammen på standveggen
  det står mot, eller den frittstående veggen det står mot, som da bygges like mye lengre så hjørnet blir ett (Bjørn
  15.12.2026: et bakrom flyttet ut langs bakveggen mistet hjørnet sitt). En arm tegnet på 1 m fra bakveggen gir slik et lager på 1040, mens tegningen står på 1000, og neste
  vegg som tegnes i hele meter, kobler seg på. Står punktet på en Flex-stolpe med ledig flate mot døren, er stolpen
  karmen; dekker en ramme på veggen stolpens flate, står 194-en mot veggen som midt i et felt. Det som er tegnet, sjekkes
  mot døråpningen slik den er tegnet: en tekstilvegg i linje med døren blir stående og bygges videre fra døren, selv
  om døren bygges 40 mm ut fra veggen (Bjørn 9.12.2026). Kan ikke det som står i
  det andre punktet flyttes (en Flex-stolpe, flere vegger, eller en vegg i linje med armen i armens andre ende), er
  døren ikke bygget. Døren er en kobling som en vegg (Bjørn 9.12.2026: appen kjenner igjen et koblet hjørne, hva som
  enn møtes der): ender en ramme på veggen i 194-ens punkt, er 194-en et vanlig koblingspunkt for døren og rammen, som
  194 mellom rammer (over). Rammen ender mot 194-ens side og boltes til den (to bolter, hver i en 505), og 194-en står på
  gulvet uten fotplate. Egen 194 på fotplate får døren bare der ingenting kobles til punktet. Ingen ramme står inn i en
  annen ramme eller stolpe (Bjørn 8.12.2026): en ramme på veggen ved 194-en bygges så lang som det ledige spennet.
  Spennet regnes av hvor stolpen står og hvor bred den er, ikke av et fast mål. Står 194-en midt foran en ramme på
  veggen, er det en T som når en vegg tegnes dit (X11, Bjørn 13.12.2026): rammen deles i punktet, og begge delene og
  døren kobles på 194-en, også når døren settes ut fra en fri ende og svinges mot veggen. Rommet leses av det tegnede, med standveggene som sider (X22).
  **Dør som står alene** (Bjørn 6.12.2026: brukeren står fritt i rekkefølgen på hva som tegnes): pennen setter også
  døren på åpent gulv, som Flex-døra på en tom standkant, med samme forhåndsvisning og sikte før slipp. Linjen er
  rutelinjen nærmest pekeren, langs eller på tvers, og modulen sentreres på pekeren i hele meter, 250 med Fin og 10 mm
  med Fri. Hver karm er en Flex-stolpe der, ellers en egen 194 på fotplate; et punkt på en systemveggs linje får sin
  egen 194 mot veggen, eller deler 194-en med en ramme på veggen som deles der (X11, Bjørn 13.12.2026). Ingenting kan stå i modulen, og den må stå
  på standen. Tegnes en tekstilvegg som ender i et av dørens punkter, i linje eller i hjørne, er den karmen der fra da
  av; døren er den samme seksjonen, med samme slag, hengsel og dekor. Tas veggen bort, står døren alene igjen. Pillen sier «frittstående», og Delete tar
  døren bort.
  **Flytt og roter** (Bjørn 6.12.2026, som Flex-døra i D8): i Velg dras tekstildøren selv; med Tekstildør-pennen har den
  et flyttegrep midt i åpningen. Døren tas ut (åpningen fylles igjen, som Delete), og settes der den slippes, slik
  pennen ville satt den der: i en tekstilvegg, i en åpning, ut fra en fri ende eller alene på gulvet, i hele meter, 250
  med Fin og 10 mm med Fri. Den beholder slagsiden og hengselenden og følger D7; kan den ikke stå der, stopper den på
  siste plass bakover langs draget. Den er den samme seksjonen etterpå, med sin egen dekor. Planen viser resultatet før slipp, og døren er fortsatt valgt etterpå. Roter gjør
  det samme som på en vegg: i en tekstilvegg snu-grepet til veggens gruppe (M6), alene snus døren 90° om midten, på 250.
  *Bjørn 6.12.2026, 8.12.2026, 12.12.2026 og 16.12.2026 (ramme på vegg inn i et innvendig hjørne står kort med 194-ens rekkevidde); også 9.12.2026, 11.12.2026, 13.12.2026 og 15.12.2026 · kode `src/domain/textile/posts.ts`, `src/domain/textile/doorShift.ts`, `src/calc/textile/free.ts`, `src/calc/textile/placement.ts`, `src/ui/editor/plan/pill/wall.tsx`, `src/domain/textile/door.ts`, `src/domain/textile/edit.ts`, `src/ui/editor/edits.ts`, `src/ui/editor/plan/pointer/opening.ts`, `src/ui/editor/plan/grips.ts` · test `src/calc/textile/posts.test.ts`, `src/calc/textile/freeDoor.test.ts`, `src/ui/editor/plan/textileDoorMove.test.ts`, `src/domain/textile/doorFrameCorner.test.ts`, `src/test/examples.test.ts`*

- **X24 Løs opp.** Hvert koblingspunkt mellom tekstilvegger har én bryter, «Løs opp», i hjørnepillen (Bjørn 9.12.2026):
  et hjørne eller en T, frittstående, på systemvegg eller mellom dem. Koblet er standard, og motoren velger 92LTX eller
  194 (X7, X23). Løst opp er det som for en disk (Bjørn 10.12.2026): to ting som flyttes hver for seg. Rammen som
  viker, flyttes av i tegningen langs seg selv, med samme tegnede lengde, og møter da ingenting: den kobles ikke, og
  ingen 92LTX eller 194 står der. I et hjørne viker den korteste rammen (like lange: den langs x står). I en T blir
  veggen som går gjennom hel igjen (to frittstående i linje blir én, de to delene av en ramme på vegg blir én), og
  grenen viker. En frittstående vegg viker for en ramme på vegg. Den flyttes så langt at den står klar: en fotplate
  støtter bare rammen den er festet til (Bjørn 9.12.2026), så platene treffer ikke hverandre (F2). I et hjørne står den
  et halvt platemål fra den andres senterlinje (200 mm med 740), i en T bare der veggen gjennom har en plate ved
  punktet, ellers inntil flaten; mot en ramme på vegg inntil rammens flate. Hindrer noe flyttet (en vegg, en annen
  tekstilvegg, standens kant), står den der den er, med enden løs (`Textile.loose`), og bygges så mye kortere. Mellom
  rammer på to systemvegger flyttes rammen på den korteste veggen inntil den andre (X10), og pillen har «Koble» der.
  Ellers kobles de igjen ved å dra dem sammen (magnet, M4). En ramme mot en ramme sperrer sporet der, så det er en
  dårligere løsning enn koblet (M7). Der en dørkarm står, finnes ikke bryteren ennå (Bjørn 9.12.2026: bygget i
  motoren, skjult): er hjørnet løst opp, står døren alene på egne 194 på fotplate, og rammene står mot stolpens flate.
  Det er én funksjon med to innganger (Bjørn 10.12.2026): «Løs opp» i hjørnepillen løser det ene punktet, og «Løsne» i
  pillen eller skuffen til en valgt frittstående ramme løser alle punktene rammen har, med den valgte rammen som den som
  viker (i en T viker likevel grenen, og veggen gjennom blir hel).
  *Bjørn 9.12.2026 og 10.12.2026 · kode `src/calc/textile/loosen.ts`, `src/domain/textile/cornerJoin.ts`, `src/calc/textile/ends.ts`, `src/domain/textile/mounts.ts`, `src/domain/textile/posts.ts`, `src/domain/textile/door.ts`, `src/ui/editor/plan/pill/wall.tsx` · test `src/domain/textile/loose.test.ts`, `src/domain/textile/tees.test.ts`*

## M · Magnet og kobling

Felles for innervegger og frittstående tekstilvegger (Bjørn 20.11.2026, plan
[Magnetisme og kobling](https://claude.ai/artifact/4s5tA5NuNQjQkQV5AztFi2)). Bare det byggesystemet fester, er koblet;
ellers står delene bare ved hverandre (Bjørn 21.11.2026, [Fysiske regler](https://claude.ai/artifact/CY3w79LdPnavwrR6MVKXiB)).

- **M1 Hva som er koblet.** Bare det byggesystemet fester: to systemvegger der en ende står på den andre (et hjørne, en
  T, ende mot ende), to frittstående tekstilvegger i et 92LTX-hjørne (X7) eller på en 194 i hjørne, T eller kryss (X23), og en tekstilvegg montert på en systemvegg
  (X13), som da er en del av veggen. En tekstilvegg som ender mot en systemvegg, eller en systemvegg som ender mot en
  tekstilvegg, står bare inntil: det finnes ikke beslag for den T-en (Bjørn 21.11.2026; kobling mellom tekstil og Flex
  er utsatt, Bjørn 12.12.2026, se ikke-bygget). Koblingen lagres ikke, den
  leses av hvor delene står (som V10). Delene som henger sammen slik, er en gruppe: vegger eller tekstilvegger, aldri
  begge. En gruppe vegger koblet til en vegg som står fast (standvegg), er forankret.
  En vegg tar med seg tekstilveggene som er montert på den: flyttes, snus, strekkes eller kortes den, følger de med på
  samme sted langs veggen (en ramme som stikker ut over en kortere vegg, kortes til veggen); fjernes veggen, går de med.
  Én funksjon gjør dette for alle redigeringer av vegger (flytt, grupper, rom, standstørrelse).
  *Bjørn 20.11.2026 og 21.11.2026 · kode `src/domain/joints.ts`, `src/domain/textile/mounts.ts` (`carryTextiles`), `src/ui/editor/edits.ts` · test `src/domain/joints.test.ts`, `src/domain/textile/mounts.test.ts`*
- **M2 Gruppen flyttes som én ting.** Klikk og dra i en del av en gruppe som står fritt, flytter hele gruppen: to 1 m
  vegger koblet i et hjørne flyttes som et hjørne, et tekstilhjørne som et hjørne. Dører, folie, hyller og tekstil på
  veggene går med. Vegger flyttes i hele meter som en innervegg (V7), 250 med Shift eller Fin; tekstilvegger alltid i 250
  (`rules.textile.grid`, så Shift og Fin endrer ingenting). Det som bare står inntil, blir stående. Kan en del ikke stå der (utenfor standen, inn på en
  standvegg, en vegg gjennom en tekstilvegg, F1), stopper draget ved siste sted som går.
  *Bjørn 20.11.2026 og 21.11.2026 · kode `src/domain/joints.ts`, `src/domain/edit.ts`, `src/ui/editor/plan/pointer/freeMove.ts` · test `src/domain/joints.test.ts`, `src/domain/standWalls.test.ts`*
- **M3 Forankret gruppe.** Er en gruppe vegger koblet til en vegg som står fast, flyttes bare det du drar, og naboene
  tar det opp så koblingene holder: en innervegg flyttes sidelengs, og innervegger som ender på den (hjørne eller T)
  blir lengre eller kortere. Ingen del blir kortere enn sitt minste mål. En tekstilvegg er aldri forankret, for ingenting
  holder den til en vegg.
  *Bjørn 20.11.2026 og 21.11.2026 · kode `src/domain/joints.ts`, `src/domain/edit.ts` · test `src/domain/joints.test.ts`, `src/domain/standWalls.test.ts`*
- **M4 Magnet.** Magneten hjelper å treffe en kobling (M1), og er oppførsel i verktøyet, ikke en regel om hvor noe kan
  stå. Under draget hopper en ende av gruppen som står fritt, inn på en del den kan kobles til når den kommer innenfor
  300 mm på hver led, samme avstand som når diskene slås sammen: en veggende på en annen vegg, helst på enden (hjørne
  eller ende mot ende), ellers på linjen (T); en tekstilende på enden av en annen tekstilvegg (hjørne, 92LTX eller 194); og en
  tekstilvegg parallelt med en veggflate monteres (X13). Den trekker aldri en vegg inn mot en tekstilvegg eller
  omvendt, og aldri slik at en vegg legger seg langs en annen. Står en ende allerede mot noe, hopper ingenting. Slippes
  den der, er de koblet (M1); mens den står der, sier planen «Slipp for å koble». Med Alt slipper den forbi, en innervegg også med Løsne (M5).
  *Bjørn 20.11.2026 og 21.11.2026; også 22.11.2026 · kode `src/domain/joints.ts`, `src/domain/edit.ts`, `src/domain/textile/mount.ts` · test `src/domain/joints.test.ts`*
- **M5 Løsne.** «Løsne» i pillen på en innervegg som er koblet til noe er en innstilling
  så lenge den er valgt: dra flytter da bare den, som om ingenting var koblet til, og hjørnet blir fri ende igjen. På PC
  gjør Alt + dra det samme for alle vegger, og slipper forbi magneten (M4). På en frittstående tekstilvegg løser «Løsne»
  alle koblingene den har med en gang, med samme motor som «Løs opp» (X24), og den valgte rammen er den som viker i
  hvert punkt (Bjørn 10.12.2026: én funksjon, to innganger). Knappen vises bare når rammen er koblet. På en tekstilvegg
  montert på vegg tar «Løsne» den av veggen med en gang, så den står fritt foran veggen (X13).
  Hvert hjørne der tekstilvegger møtes, har sin egen pille: klikk på hjørnet. Den sier om det er en 92LTX eller en 194
  og hvorfor (hjørnet ses bare innenfra, ulik høyde, dørkarm, rammer møtes), og har bryteren «Løs opp» / «Koble»
  (X24).
  *Bjørn 20.11.2026, 21.11.2026 og 8.12.2026 · kode `src/domain/joints.ts`, `src/domain/edit.ts`, `src/domain/textile/cornerJoin.ts` (`freeCorners`), `src/calc/textile/loosen.ts` (`loosenFrame`), `src/ui/editor/plan/pill/wall.tsx`, `src/ui/editor/plan/pointer/select.ts` · test `src/domain/joints.test.ts`, `src/calc/textile/corners.test.ts`, `src/domain/textile/loose.test.ts`*
- **M6 Grep på vegger og tekstilvegger.** Innervegger og frittstående tekstilvegger har de samme grepene som disker,
  rom og møbler, i det felles grepsystemet: endegrep på frie ender (V13, X12; en ramme på systemvegg på begge ender), et hjørnegrep der to armer møtes, som
  flytter hjørnet så begge armene blir lengre eller kortere (resten som M3; en tekstilvegg som da blir null lang, fordi
  armen når noden den andre enden står mot (dørkarm, annen vegg), går bort, som en romside i R8: fyllveggen ved en dør
  tas opp; en fri arm som brettes til null går ikke), og for en gruppe som står fritt et
  flyttegrep (fire piler, midt på delen som er valgt) og et rotergrep (ut fra hjørnet nede til høyre av boksen rundt
  gruppen) som snur hele gruppen 90° om midten, på 250-rasteret og innenfor standen. Dører, hyller, tekstil og
  platefarger følger veggene. Grepene virker i Velg, med Vegg- eller Tekstil-pennen og i 3D; flyttegrepet vises bare
  med pennen, i Velg er hele delen grepet. En forankret gruppe (M3) har ikke flytte- eller rotergrep. «Roter» i pillen
  på en frittstående tekstilvegg snur gruppen den er i. Et hjørne mellom to rammer på systemvegger står der veggene står,
  så det har ikke hjørnegrep; det velges med et trykk og har pillen i M5.
  *Bjørn 20.11.2026, 12.12.2026; også 21.11.2026, 6.12.2026 og 7.12.2026 · kode `src/domain/groupGrips.ts`, `src/domain/joints.ts`, `src/ui/editor/plan/grips.ts`, `src/domain/plateDecor.ts` · test `src/domain/groupGrips.test.ts`, `src/domain/lego.test.ts`*
- **M7 Koblingspunkt.** Hver kanal i en profil er et mulig koblingspunkt (Bjørn 15.12.2026): en 43TX har tre (enden
  og de to sidene), en 94 og en 194 fire, en 92LTX bare tekstilspor og ingen kanal. Det kobles aldri mot en side med
  duk, for tekstilsporet der må være tilgjengelig for montering og demontering; en side uten duk (X20, som innsiden av
  et bakrom eller lager, der det som standard ikke er duk) kan kobles på. Der en kobling ellers ville tatt et spor, står
  en 194 som delene deler. Slik leses:
  - en dør i hjørne mot en tekstilveggs ende: siden mot døren uten duk er karm, med duk står en delt 194 (X21, X23);
  - en dør i linje: endekanalen har aldri duk, så rammeenden er karm (X21);
  - en dørkarm i et hjørne er aldri 92LTX (X23);
  - en ramme som står mot en annen ramme (en løst opp T eller et hjørne, X24, og en ramme utenpå en ramme, X11), sperrer
    sporet: en dårligere løsning enn koblet, og koblet er standard.
  *Bjørn 15.12.2026 (presiserer «koblingspunkt» i regelen 13.12.2026); også 6.12.2026 og 8.12.2026 · kode `src/domain/textile/posts.ts`, `src/domain/textile/door.ts`, `src/domain/textile/free.ts` · test `src/calc/textile/cornerDoor.test.ts`*

## F · Fysisk volum

Reglene bygger på byggesystemet og fysikken, ikke på forbud (Bjørn 21.11.2026: «Jeg vil at vi skal bygge regler
basert på byggesystem og fysiske lover, ikke kunstige begrensinger»). Tegneverktøyet gir byggeklosser som settes
sammen der byggesystemet kan feste dem (M1), og ellers bare står plassert ved hverandre.

- **F1 Fysisk volum.** Hver del tar plass: en systemvegg 20 mm dyp mellom stolpene (skinne 92 og 91 med plate) og
  40 mm ved stolpe 94, en tekstilramme 40 mm, en disk eller et møbel sitt fotavtrykk. Der to volum ville overlappe, kan
  delene ikke stå, og pennen, grepet eller draget stopper og sier hvorfor; inntil hverandre er lov. En frittstående
  tekstilvegg som ender mot en systemvegg, stopper mot stolpenes flate, 20 mm fra veggens linje (mot en ramme på
  veggen: X11), og blir like mye kortere. Planen tegner den der den står, som kalkylen. En systemvegg kan ikke ende
  midt på en tekstilvegg, for endestolpen ville stått i rammen; en vegg som tegnes, dras eller strekkes dit, stopper,
  og tekstilveggen blir stående (den tas aldri bort av en endring på veggene). Disker og møbler holder seg utenfor
  rammen, og en tekstilvegg som flyttes, tegnes eller roteres inn i en disk eller et møbel, stopper.
  *Bjørn 21.11.2026 · `rules.wall.post`, `rules.textile.depth` · kode `src/domain/textile/free.ts`, `src/calc/textile/placement.ts`, `src/domain/objects.ts`, `src/ui/editor/edits.ts` · test `src/domain/textile/free.test.ts`, `src/calc/textile/placement.test.ts`, `src/calc/footPlates.test.ts`, `src/ui/editor/edits.test.ts`*
- **F2 Fotplater og justeringsføtter.** På gulvet tar justeringsfoten under en stolpe 40 × 40. En frittstående
  tekstilveggs fotplater (740, 400 × 400, toveis med skruehull i senter, eller 730) ligger utenfor føttene, ikke inne
  mellom dem under veggen: parallelt med en systemvegg står rammen minst en halv fotplate pluss en halv fot ut fra
  veggens linje (220 mm med 740, 170 med 730). Nærmere monteres den på veggen (X13). Fotplatene kan heller ikke ligge
  på en støtteplate 750 (under en vegg som står fritt, S2, eller under en takdragers egen stolpe, T12), på fotplatene
  under en annen tekstilvegg eller på en justeringsfot. Møbler står ikke på en fotplate, verken under tekstilvegger
  eller systemvegger; disker står over fotplater på innsatser (K23). En endring som ville lagt noe der, avvises med en
  melding som sier hva som er i veien; det som alt lå slik, blir stående.
  *Bjørn 21.11.2026 · `RECIPES.wall.footprint`, `RECIPES.textileFrame.feet`, `RECIPES.wall.support.foot` · kode `src/domain/textile/free.ts`, `src/domain/textile/mount.ts`, `src/calc/footPlates.ts`, `src/domain/objects.ts`, `src/ui/editor/edits.ts` · test `src/domain/textile/free.test.ts`, `src/domain/textile/mount.test.ts`, `src/calc/footPlates.test.ts`, `src/ui/editor/edits.test.ts`*

## G · Gulv

- **G1 Teppefliser.** Legges i rutenettet på 0,5 m: 1 × 1 som standard, 1 × 0,5 og 0,5 × 0,5. En flis kan starte i
  hvilken som helst celle, og fliser overlapper aldri. Plukkes per størrelse og farge.
  *Bjørn 1.11.2026 · `rules.floor.cell` · kode `src/domain/floor/tiles.ts` · test `src/domain/floor/floor.test.ts`*
- **G2 Auto og fast størrelse.** Auto legger 1 × 1 der den passer, ellers den største flisen som passer, og kutter aldri.
  En fast størrelse dekker det som ligger der og kutter fliser som bare delvis dekkes.
  *Bjørn 1.11.2026 · kode `src/domain/floor/brush.ts` · test `src/domain/floor/floor.test.ts`*
- **G3 Engangsteppe.** Legges i baner fra en rull 2 m bred, lengde i 0,5 m, langs standens lengste side som standard
  (kan snus). Siste bane kappes på langs. 10 cm ekstra i hver ende; avkappet er alltid svinn. Kunden betaler lagte m²,
  plukklisten har løpemeter fra rullen og teip langs omriss og skjøter.
  *Bjørn 1.11.2026 · `rules.floor.rollEnd`, katalogens `roll` · kode `src/domain/floor/lanes.ts` · test `src/domain/floor/floor.test.ts`*
- **G4 Fyll.** Fyll foreslår hvordan rullen kappes og legges over et område, rangert etter intern kost (materiale, teip,
  arbeid; satsene er forslag). Arbeidet regnes med montørens timekost, samme som for Foga, tekstil og møbler (Bjørn
  7.11.2026). Deling på langs finnes bare som forslag fra Fyll. Gulvpennen for engangsteppe er én malerkost (Bjørn
  11.11.2026, Bane er fjernet): dra et område, klikk ledig gulv for å fylle alt ledig gulv, eller klikk en bane for å
  gi den pennens farge; spannet fyller hele standen. Retning og andre legginger velges i skuffen eller med R på en bane.
  *Bjørn 1.11.2026 · kostgrunnlaget `parametere.carpet`, timekost fra `parametere.labour` (`pricing.carpet`) · kode `src/domain/floor/rollFill.ts` · test `src/domain/floor/rollFill.test.ts`*
- **G5 Under rom og vegger.** Gulvet legges under rom og vegger.
  *Bjørn 1.11.2026 · kode `src/domain/floor/lanes.ts` · test `src/domain/floor/floor.test.ts`*

## H · Hylle

- **H1 Hylle i veggfelt.** Rett hylle 6311, d 30 cm: én hylleplate melamin hvit 18 × 300 × 976 i ett veggfelt mellom to
  stolper 94 (1000 c/c), på en side av veggen som kan ta dekor. Platen ligger inn i det innvendige hjørnet på stolpen og
  kjøpes ikke hos Foga. Hyller tegnes med eget verktøy og flere kan stå over hverandre i samme felt.
  *Bjørn 8.11.2026; også 9.11.2026 · `RECIPES.shelf.board`, `rules.shelf.board` · kode `src/domain/fittings.ts`, `src/domain/shelves/model.ts`, `src/foga/recipes.ts` · test `src/domain/shelves/shelves.test.ts`*
- **H2 Knekter i rad.** Hver hylle står på én knekt i hver av sine to stolper. Står to hyller i nabofelt på samme side og
  i samme høyde, deler de én 91FF (dobbel flens) i stolpen mellom seg; alle andre knekter er 91F (én flens). En rad på
  n hyller er n plater, 2 × 91F og (n − 1) × 91FF.
  *Bjørn 8.11.2026 og 9.11.2026 · `RECIPES.shelf.end`, `twin` · kode `src/domain/shelves/brackets.ts`, `src/calc/bom/engine.ts`, `src/calc/lines/shelves.ts` · test `src/calc/shelves.test.ts`*
- **H3 Knekt.** 91F (873 043 22) og 91FF (873 044 22) kappes 290 mm og festes med én 600 inn i stolpens kanal. Plukkes
  som ferdig enhet, knekt med 600.
  *Bjørn 8.11.2026; også 9.11.2026 · `RECIPES.shelf.bracket`, `coupling` · kode `src/calc/bom/engine.ts`, `src/foga/recipes.ts` · test `src/calc/shelves.test.ts`*
- **H4 Høyde.** Hyllens høyde er overkant plate fra gulv, i trinn på 50 mm, fra 100 til 2400 mm. Over 2100 mm er lov, men
  med advarsel: varer kan ikke settes synlig over toppen av standveggen. En ny hylle får 1300 mm, eller høyden til en
  hylle ved siden av, så raden fortsetter (H2). Hurtigvalg 500, 900, 1300, 1700 og 2100 mm (100 er laveste mulige, ikke
  en vanlig plassering). Hyller legges til i én og samme rekkefølge, i et felt («Hylle til i feltet», Rad til, Shift på
  hyllepensla) og på hele veggen («+ Hylle», «+ Hyllerad»): neste hurtigvalg over, så under, så 100 mm, så feltet har
  jevne ca. 400 mm; først deretter midt i største ledige mellomrom.
  *Bjørn 8.11.2026, endret 9.11.2026 · `rules.shelf.min`, `max`, `high`, `step`, `heights`, `start` · kode `src/domain/shelves/model.ts` · test `src/domain/shelves/shelves.test.ts`*
- **H5 Lysmål.** Minst 100 mm lysmål mellom hyller over hverandre i samme felt, fra overkant nedre plate til underkant
  øvre. Veggrisset viser lysmålet, så kunden ser om utstyret får plass. Hvor en hylle kan stå og om den holder
  lysmålet (H1, H5, H6, H9) sjekkes ett sted, `shelfFits`, som alle verktøy og oppryddingen etter en endring går gjennom.
  *Bjørn 8.11.2026, endret 25.11.2026; også 6.11.2026 · `rules.shelf.gap` · kode `src/domain/shelves/model.ts`, `src/domain/shelves/edit.ts` · test `src/domain/shelves/shelves.test.ts`, `src/domain/shelves/corners.test.ts`*
- **H6 Hvor hyller kan stå.** Ikke i dørfelt eller åpning, ikke der en tekstilvegg dekker feltet eller holder stolpen,
  ikke på frittstående tekstil (43TX er ikke 94). Hver stolpe må ha ledig kanal mot hyllens side, eller være et
  innvendig hjørne (H9): går en annen vegg ut fra stolpen mot den siden, står hyllen i hjørnet på 01-skinne. Foran print
  og dekal er lov.
  *Bjørn 8.11.2026, endret 10.11.2026; også 9.11.2026 · kode `src/domain/fittings.ts`, `src/domain/shelves/corners.ts` · test `src/domain/shelves/shelves.test.ts`, `src/domain/shelves/corners.test.ts`*
- **H7 Pris per hylle.** Samme pris per hylle alene og i rad, som systemvegg (fast katalogpris; kostmotoren gir kost og
  tid). Direkte tid 1,5 min opp og 1 min ned per hylle, også i hjørner. Indirekte tid per ordre kommer i tillegg:
  vareplukk 10 min én gang per ordre med hyller, og gange 20 min til og fra montering (på arbeidsordren) og 20
  til og fra demontering, én gang per ordre for alle produkter (`gange-montering`, `gange-demontering`). Stolpene er en del av
  veggen: bare plukklisten bryter ut knekter, skinner, 600 og plater.
  *Bjørn 8.11.2026, endret 10.11.2026 · `EXAMPLE_TIMES` (`montering-hylle`, `vareplukk-hyller`) · kode `src/calc/lines/shelves.ts` · test `src/calc/shelves.test.ts`*
- **H8 Veggriss med hyller.** Arbeidsordren har et veggriss for hver veggside med hyller: hyllene målsatt fra gulv
  (overkant plate) og lysmålet mellom hyller over hverandre, med modulkjeden c/c under veggen. Veggskuffen viser det
  samme. Tilbudet viser hyller bare i 3D, uten veggriss. I et hjørne viser veggrisset 01-skinnene på
  veggen, og under det står hvert hjørne for seg: skinnens lengde, senter fra hjørnestolpen og hva den bærer, og hvilke
  hyller som får tilpasset plate (H10–H12). En veggside som bare har en skinne for en hjørnehylle på den andre veggen,
  får også veggriss.
  *Bjørn 8.11.2026, endret 10.11.2026; også 9.11.2026 · kode `src/ui/pages/workorder/ShelfElevation.tsx`, `src/ui/editor/plan/wallDrawer/elevationMeasure.ts`, `src/domain/shelves/model.ts` · test `src/ui/editor/plan/wallDrawer/elevationMeasure.test.ts`, `src/domain/shelves/shelves.test.ts`, `src/domain/shelves/corners.test.ts`*

- **H9 Hylle i hjørne.** Et innvendig systemhjørne er likt uansett hvor det står: i enden av en vegg eller i et T-kryss
  (der er det to hjørner, ett på hver side av veggen som går ut). Hjørnefeltet er feltet ved hjørnestolpen; stolpens
  kanal mot hyllen brukes av den andre veggen, så hjørneenden av hyllen står på en 01-skinne på den andre veggens
  hjørnefelt (H12), og det feltet må kunne ta den (ikke åpning eller dør, ikke dekket av tekstil). To hyller i samme høyde
  i hjørnets to felt møtes (H11), alle andre der står alene (H10). Hyller i de to hjørnefeltene holder lysmålet i H5 også
  på tvers av hjørnet, ellers treffer platene hverandre.
  Samme artikkel 6311 og pris per hylle som ellers (H7); forskjellene står på plukklisten og arbeidsordren.
  *Bjørn 10.11.2026 · `RECIPES.shelf.corner` · kode `src/domain/shelves/corners.ts`, `src/domain/shelves/model.ts` · test `src/domain/shelves/corners.test.ts`*
- **H10 Hjørnehylle alene.** Hjørne hylleplate 960 × 290 (H13) på hjørnefeltet. Ved hjørnet ligger platens
  forkant oppå en 91 kappet 80 mm (uten flens) i en 01-skinne på den andre veggen, 200 mm ut fra hjørnestolpen til
  skinnens senter, med 4,5 mm klaring fra plateenden til skinnen. Skinnen skal stå minst 50 mm innenfor platens forkant,
  så hyllen ikke skyves av. I bakkant står platen på en skinne på sin egen vegg (H13). I den andre enden står en vanlig
  knekt (H2).
  *Bjørn 10.11.2026, endret 25.11.2026 · `RECIPES.shelf.corner` (`short`, `single`, `boards.corner`) · kode `src/domain/shelves/corners.ts`, `src/domain/shelves/brackets.ts`, `src/calc/bom/engine.ts`, `src/calc/lines/shelves.ts` · test `src/domain/shelves/corners.test.ts`*
- **H11 Hyller som møtes i hjørnet.** Veggen som er tegnet først får hjørne hylleplate 960 × 290 (H13), veggen som er tegnet
  sist 2/3 hylleplate 655 × 300 og 01-skinnen med twins. Skinnen står rett foran hjørneplatens forkant (1 mm klaring),
  med en 91FF 290 mm: én flens bærer hjørneplatens forkant, den andre enden av 2/3-platen (2 mm klaring). Hjørneplaten
  står også i bakkant på en skinne på sin egen vegg (H13); 2/3-platen trenger ingen, 91FF bærer hele enden. I de ytre
  stolpene står vanlige knekter (H2).
  *Bjørn 10.11.2026, endret 25.11.2026 · `RECIPES.shelf.corner` (`play`, `boards.twoThirds`) · kode `src/domain/shelves/corners.ts`, `src/domain/shelves/brackets.ts`, `src/calc/lines/shelves.ts` · test `src/domain/shelves/corners.test.ts`*
- **H12 01-skinne i hjørnet.** 01 (873 001 22) henger fra toppskinnen 92 med en 01-kanal-krok og plukkes som enhet med
  kroken. Skinnen finnes i én lengde per hurtigvalg i H4 og laveste høyde, fra veggens topp ned under knekten til en
  hylle der (490, 890, 1290, 1690, 2090 og 2490 mm); den korteste som rekker ned under den laveste knekten den bærer
  brukes. I hvert hjørnefelt er det høyst to skinner: én 200 mm fra hjørnet med korte 91 (H10, H13), som bærer både
  bakkanten av hjørneplatene på veggen selv og forkanten av hjørneplatene som står alene på den andre veggen, og én
  med twins for hyller som møtes (H11). De holdes adskilt fordi en hylle alene på 91FF har ingenting som holder
  skinnen, så den svinger ut. Et hjørne trenger dermed høyst tre skinner (Bjørn 25.11.2026: færrest mulig å plukke).
  *Bjørn 10.11.2026, endret 25.11.2026 · `RECIPES.shelf.corner` (`rail`, `hook`, `boards.corner`), `railLengths` · kode `src/domain/shelves/corners.ts`, `src/domain/shelves/brackets.ts`, `src/calc/bom/engine.ts`, `src/cost/itemDefs.ts` · test `src/domain/shelves/corners.test.ts`, `src/calc/shelves.test.ts`*
- **H13 Hjørneplate sikres i bakkant.** En hylle skal alltid være sikret i bakkant. I hjørnet mangler knekten i
  hjørnestolpen, så hver hjørneplate (alene eller den som møter en 2/3-plate) står i bakkant på en kort 91 (80 mm) i en
  01-skinne på sin egen vegg, speilet av den fremre: 200 mm fra hjørnestolpen til skinnens senter. Skinnen står bak
  platen, så hjørneplaten er 10 mm grunnere enn en vanlig plate, 960 × 290: forkanten står der den alltid gjør, og skinnen har nok gi til de
  1,5 mm som mangler. Den samme skinnen bærer forkanten av en hjørnehylle alene på den andre veggen (H10, H12).
  *Bjørn 25.11.2026 · `RECIPES.shelf.corner` (`short`, `single`, `boards.corner`), `railAlong` · kode `src/domain/shelves/corners.ts`, `src/domain/shelves/brackets.ts`, `src/calc/bom/engine.ts`, `src/ui/pages/workorder/ShelfElevation.tsx` · test `src/domain/shelves/corners.test.ts`, `src/calc/shelves.test.ts`*

## K · Disk

Alle disker og podier tegnes i Disker og podier (tast D) og bygges etter de samme reglene. K1–K6 beskriver bygget, med
Bardisk 6560 som mønster, K7–K12 mål, seksjoner og høyde, K13 pris og plukk, K14–K20 det man gjør med en disk som står,
K22 standardvarene og K23 disker over en fotplate.

- **K1 Bardisk 6560.** Disken på lager er 1020 × 520 × 1040 mm utvendig: én kasse av Foga-profiler, lukket foran og i
  begge ender, åpen bak der standpersonalet står. Den kommer ferdig montert og plukkes som 1 stk så lenge lageret rekker.
  I tilbudet er den én linje per stk til fast pris (1320 kr); kalkylen regner kost og tid fra det den er bygget av
  (K2–K5). Den er et ferdig oppsett i Disker og podier (K22); andre lengder og fasonger bygges på stedet (K10–K13).
  *Bjørn 11.11.2026 · `RECIPES.counter.stock` · kode `src/foga/recipes.ts`, `src/catalog/defaultCatalog.ts`, `src/calc/lines/objects.ts`, `src/cost/itemDefs.ts` · test `src/foga/counter.test.ts`, `src/calc/counter.test.ts`*
- **K2 Hjørnestolpe.** 92L (873 050 22, 30 × 30, kanal på de to innersidene) i hvert hjørne, hele høyden 1040 mm, med de
  lukkede sidene ut. Disken står rett på gulvet uten justeringsfot, så disker kan settes helt inntil hverandre. Over en
  fotplate står den på innsats 700 (K23).
  *Bjørn 11.11.2026 · `RECIPES.counter.nodes`, `height`, `profileSize` · kode `src/foga/counter.ts` · test `src/foga/counter.test.ts`*
- **K3 Skinner.** 93 (873 060 22, 30 × 40, kanal i begge ender og på innsiden) rundt alle fire sidene i midten (750–790)
  og øverst (1000–1040), og 92 på gulvet rundt alle fire sidene, også bak der disken er åpen (Bjørn 26.11.2026, rettet
  fra 11.11.2026). Skinnene står mellom stolpene: sidens lengde − 2 × 30, altså 960 og 460. Én 600 i hver skinneende,
  24 per disk.
  *Bjørn 11.11.2026, 26.11.2026 · `RECIPES.counter.rail`, `bottomRail`, `middle`, `top`, `coupling` · kode `src/foga/counter.ts` · test `src/foga/counter.test.ts`*
- **K4 Plater.** Samme veggplate som systemveggen (V5, 3 mm) i kanalene foran og i begge ender, delt ved midtskinnen:
  976 × 726 og 976 × 226 foran, 476 × 726 og 476 × 226 i hver ende. Platen går ned i kanalen og står 2 mm kort i hver ende og 4 mm kort i toppen. Farge står i K6, print og dekal i K20.
  *Bjørn 11.11.2026 · `RECIPES.counter.plate`, `channel`, `platePlay` · kode `src/foga/counter.ts` · test `src/foga/counter.test.ts`*
- **K5 Topp og hylle.** MDF malingsmelamin Fibraplast H Barnizable hvit/hvit 6 mm, 976 × 476, ikke Foga. Toppen ligger i
  falsen på den øverste 93 (1030–1036, 4 mm under skinnens overkant), hyllen i falsen på den midterste (780–786). Platen
  står 2 mm fra skinnens kropp på alle sider.
  *Bjørn 11.11.2026 · `RECIPES.counter.board`, `boardPlay` · kode `src/foga/counter.ts` · test `src/foga/counter.test.ts`*
- **K6 Farge på disken.** Platene er veggplater i veggfargene (RAL som systemveggen). Disken har en farge, og hver plate
  kan få sin egen (Bjørn 18.11.2026): en plate er én lysåpning i en del, under, mellom eller over hyllene, og en
  skyvedør er én flate med begge bladene. Disken på lager er hvit 9010; en plate i en annen farge byttes på lageret før
  messen og tilbake etter. Prisen er den samme i alle farger (1320 kr), kalkylen tar med platebyttet per plate som
  byttes (prisartikkelen platebytte bardisk, per plate), og linjen sier hvilke farger montøren skal ha med. En disk
  bygget på stedet kuttes av veggplater i fargen, uten tillegg. Farge og print følger plateregelen (V15, V16). Fargen
  følger ikke veggenes standardfarge, og spannet på veggene farger ikke diskene: Disker og podier har sitt eget spann.
  *Bjørn 11.11.2026, 18.11.2026 · `RECIPES.counter.stock.ral`, `SectionSide.ral` · kode `src/domain/paint.ts`, `src/domain/podiumFaces.ts`, `src/foga/counter.ts`, `src/calc/lines/objects.ts`, `src/cost/itemDefs.ts` · test `src/calc/counter.test.ts`, `src/domain/paint.test.ts`*
- **K7 Mål.** Knutepunktene står på et raster på 250 mm: en seksjon er 250, 500, 750 eller 1000 c/c i hver retning. En
  lengde deles i hele meter først og resten sist, regnet fra seksjonen man startet i (1520 = 1000 + 500, 1750 =
  1000 + 750). Knutepunktet står 10 mm inn fra ytterflaten, så utvendig er c/c + 20 (270, 520, 770, 1020), skinnene
  c/c − 40 (210, 460, 710, 960), og platene og toppene c/c − 24 (226, 476, 726, 976).
  *Bjørn 12.11.2026, 13.11.2026; også 15.11.2026 · `RECIPES.counter.module`, `face`, `joint` · kode `src/foga/counter.ts`, `src/domain/counterShape.ts` · test `src/foga/counter.test.ts`, `src/domain/podiumStock.test.ts`*
- **K8 Knutepunkt.** Profilen som står i et knutepunkt, velges etter retningene den kobler: to i L gir 92L, tre i T gir
  93, fire i kors gir 94. Regelen er fysikk først og så utseende (Bjørn 8.12.2026): profilen må ha en Flex-kanal mot hver
  skinne den tar, lest av tverrsnittet, og blant dem som kan, velger disken den med færrest kanaler, så flatene ut blir
  glatte. To retninger i rett linje gir derfor 93 (92L har ikke kanal rett over). Veggen velger alltid 94, så hyller og
  annet kan henges på alle sider (V2). Hvor langt profilen rekker fra nodepunktet (der kanalenes senterlinjer krysser)
  til hver flate, leses av omrisset: 20 mot hver skinne den tar og 10 ut til en lukket flate (92L, 93), så skinnene er
  c/c − 40 og ytterflaten 10 utenfor nodelinjen. Profilen står dreid så kanalene vender mot skinnene, også i 3D. Skinnene blir like lange uansett profil; bare antall retninger profilen kan kobles i er
  forskjellig. En skjøt i en rett disk er derfor en 93 foran og en bak, og en L av 500 × 500 med to ben på 1000 har 94 i
  innerhjørnet. **I planen** har disken ett omriss rundt hele seg, innenfor ytterkanten: hel strek der den er lukket og en
  tynn, lys hårstrek der den er åpen (Bjørn 13.11.2026: stiplet i planen hører til gangside og takdrager, og uten strek
  forsvinner en hvit disk på hvitt gulv). En tynn delelinje går på tvers av disken der to seksjoner møtes, over
  94-skinnen mellom dem. Valgt disk viser utvendig helmål: bredde og dybde på siden mot midten av standen, en L sine to
  ytre lengder. Arbeidsordren viser helmålene på alle disker som bygges på stedet; en standardvare (K22) får ingen.
  *Bjørn 12.11.2026 · `RECIPES.counter.nodes`, `innerRail` · kode `src/foga/counter.ts` · test `src/foga/counter.test.ts`*
- **K9 Tid for disk bygget på stedet.** Plassholder til Bjørn har målt: 24 min i alt per hel meter (plukk, vask og
  transport 2 + 2 + 2, montering 12, demontering 6; 13 og 7 før bunnskinnen bak kom til, Bjørn 26.11.2026), omtrent
  halvparten per halv meter (1 + 1 + 1, 6, 4) og 6 til per hjørne (4, 2). Platene prises som veggens (V5, Bjørn
  8.12.2026) med sin egen håndtering, så den er trukket fra meteren (1,7 + 0,8 + 1,7 per hel, halvparten per halv), og en disk på 1,0 m bygget på stedet koster
  omtrent 1320 som 6560 (20–30 min på 1 m, Bjørn). Tiden er lik i alle farger. Hvordan den telles per seksjon, står i K13.
  *Bjørn 12.11.2026 (tid forslag); også 8.12.2026 · `ITEM.counterProfile`, `counterWhole`, `counterHalf`, `counterCorner` · kode `src/calc/lines/objects.ts`, `src/cost/itemDefs.ts`, `src/foga/counter.ts`, `src/calc/bom/engine.ts`, `src/domain/counters.ts` · test `src/calc/podium.test.ts`*
- **K10 Seksjoner og pennen.** En disk eller et podie er satt sammen av seksjoner (K7), med et knutepunkt i hvert hjørne
  av hver seksjon.
  **Fasong:** fri så lenge seksjonene henger sammen langs en kant på minst 250; alle fasonger går, også L, T og kors.
  **Plassering:** knutepunktlinjene står på hele 5 cm i standen (Bjørn 16.11.2026), når disken settes, tegnes og
  flyttes. Innen 10 cm fra en vegg, en disk eller standkanten legger magneten den inntil, også når den flyttes; ved
  standkanten står den alltid inntil. Ytterflaten er diskens virkelige mål: den går aldri inn i en vegg eller en annen
  disk, og mot en standvegg står den mot veggens flate. En stolpe som står fritt på gulvet under en takdrager (T12), også
  de som følger standveggene, er i veien som en vegg, for disker og møbler (Bjørn 16.11.2026). Der den ikke får plass,
  nektes den med «Ikke plass til disken her».
  **Tegne:** med «Fri» i hurtigvalget (K22) viser pennen én seksjon 500 × 500 dempet midt under pekeren, og ingenting
  over en disk; et klikk lagrer den, et klikk på en disk velger den. Trykk og dra tegner videre fra seksjonen, som står
  fast fra trykket: i hver retning for seg vokser disken `round(d / 500) × 500` når pekeren går `d` forbi kanten, inne i
  seksjonen skjer ingenting, og begge retninger gir et rektangel.
  **Shift og Fin:** Shift bytter tegnestørrelsen til 250 (Bjørn 14.11.2026), både for seksjonen under pekeren og for
  draget. Holdes Shift inne underveis i et drag startet uten, følger kanten nærmest pekeren i 250-steg, som et
  hjørnegrep; slippes Shift, vokser det igjen i 500. Tastetrykket alene endrer aldri størrelsen. «Fin» i hurtigvalget
  gjør det samme som Shift for berøring.
  **Påbygg:** innen 300 mm utenfor en side av en disk legger seksjonen seg inntil siden i diskens raster. Den glir langs
  siden i 500-steg fra sidens ende (250 med Shift eller Fin) og stikker høyst 250 utenfor enden. Klikk og drag tegner
  som over, men kanten mot disken står fast. Påbygget blir en del av disken: én disk, én linje, diskens farge, og høyden
  til seksjonen det ligger mot. Nektes med «Disken kan ikke gå over seg selv», «En del ville stått løst» (mindre enn 250
  felles med siden) eller «Ikke plass til disken her». Pillen viser påbygget c/c og disken utvendig etterpå:
  «+ 500 × 500 · 2 020 × 1 020».
  *Bjørn 13.11.2026; også 14.11.2026 · kode `src/domain/podiums.ts`, `src/domain/counterShape.ts`, `src/domain/types.ts`, `src/domain/objects.ts`, `src/ui/grunnlag.ts` · test `src/domain/podiums.test.ts`*
- **K11 Tett bygg.** Alle utvendige sider er tette: bunnskinne 92 og toppskinne 93 på hver utvendig kant, og én
  veggplate i hele høyden i kanalene, mellom bunnskinne og toppskinne. Det er ingen midtskinne og ingen hylle i
  grunnbygget; hyller står på egne skinner (K19). Inne i disken står ingen plater og ingen bunnskinne; mellom to
  seksjoner går en 94 øverst som bærer toppen fra begge sider. Hver seksjon har sin topp, MDF 6 mm som K5, også på
  podier.
  *Bjørn 13.11.2026 · kode `src/foga/counter.ts`, `src/domain/counterShape.ts` · test `src/domain/podiums.test.ts`*
- **K12 Høyde.** CC 250, 500, 750 eller 1000: toppskinnen står med underkant i den høyden, stolpen er CC + 40 (290,
  540, 790, 1040), og platen CC − 24 høy. Høyden lagres per seksjon. Høyden i hurtigvalget (1000 til noe er valgt) gir
  høyden alt i ett drag tegnes med; et påbygg arver høyden til seksjonen det ligger mot, og høyden på en seksjon som
  står, endres etter K18. Der to seksjoner med ulik høyde møtes, står en 94 under den lave toppen og en 93 i den høyes
  høyde mot den lave siden, og trinnet lukkes med en plate mellom dem, høydeforskjellen − 24 høy; stolpene der går til
  den høye. **Visning (Bjørn 15.11.2026):** CC vises aldri, fordi det er vanskelig å måle på stedet. Et valg
  (hurtigvalget, skuffen, grepene i risset, også hyllene i K19) heter etter trinnet, «25 / 50 / 75 / 100 cm». Et mål
  (pille, tilbud, risset og arbeidsordren) er fra gulvet til toppen av skinnen, CC + 40: «H 540», og «540/1040» når
  disken har flere høyder (`heightName`, `outerHeight`).
  *Bjørn 13.11.2026 · kode `src/foga/counter.ts`, `src/domain/podiums.ts`, `src/ui/editor/plan/quick/podium.tsx` · test `src/domain/podiums.test.ts`*
- **K13 Pris og plukk for Disker og podier.** Ett katalogprodukt per funksjon for det som bygges på stedet: «Disk»
  (6571) under Disker og «Podie» (6572) under Podier (varenumrene er midlertidige). Hver er priset av kostmotoren fra
  delene og arbeidet, likt i alle farger, én linje per disk eller podie, «bygget på stedet L × D × H mm», og delene
  plukkes løse under Disker. Alle navn hentes fra produktlisten (Bjørn 14.11.2026): linjen, pillen, skuffen,
  arbeidsordren og hurtigvalget heter det produktet heter. Det som tegnes med «Disk» i hånden, er en disk, og med
  «Podie» et podie. Det «Fri» tegner, er standardvaren det er (K22) sin funksjon, ellers en disk når fasongen ikke er
  dypere enn 500 noe sted (ingen 750 × 750 får plass i den), ellers et podie; det bestemmes når det tegnes, og et påbygg
  beholder sitt. Toppene har prisartikler
  for alle målene i K7. Tid (K9): `counterWhole` per seksjon med lengste side over 500, `counterHalf` per seksjon
  ellers, `counterCorner` per innvendig hjørne i omrisset.
  *Bjørn 13.11.2026; også 11.11.2026, 14.11.2026 og 18.11.2026 · `ITEM.counterBoard`, `counterWhole`, `counterHalf`, `counterCorner` · kode `src/calc/lines/objects.ts`, `src/cost/itemDefs.ts`, `src/catalog/defaultCatalog.ts`, `src/catalog/podium.ts`, `src/domain/podiums.ts`, `src/ui/editor/podiumPen.ts` · test `src/calc/podium.test.ts`, `src/domain/podiums.test.ts`, `src/ui/editor/podiumPen.test.ts`*
- **K14 Grep på valgt disk.** En valgt disk viser grep som i et CAD-verktøy, i Velg og med pennen: ett midt på hver
  rette side av omrisset (hele siden, også over flere seksjoner) og ett i hvert hjørne av boksen rundt (flytter de to
  sidene av boksen som møtes der). **Flytt:** et flyttegrep (rundt, fire piler) står på disken så langt fra lenker og
  andre grep som det går og flytter hele disken, også med pennen (Bjørn 15.11.2026); et klikk på det gjør ingenting. I
  Velg vises det ikke: der er hele disken et flyttegrep. **Roter:** et rotergrep (rund pil) ut fra boksens nedre høyre
  hjørne dreier disken om midten i 90°-steg, siden sider, skjøter og standardform følger standens linjer. Et valgt møbel
  har rotergrepet også (ikke et rundt møbel alene), i 90°-steg og 15° med Shift eller Fin, og står det i veien, dreies
  det så langt det går. **Kantgrep:** flytter kanten i 500-steg, 250 med Shift eller Fin. Ut: seksjonen ved siden
  strekkes til 1000 før en ny legges til (K7); en seksjon som bare delvis ligger langs siden, strekkes ikke, det legges en
  ny ved siden av. Inn: seksjoner krympes og fjernes, vist med skravur før slipp; to seksjoner som da får plass i én
  (samme spenn, høyde, hyller og valg på sidene, til sammen høyst 1000), blir én. Minste disk er 250 × 250. Nektes med
  «En del ville stått løst», «Disken kan ikke gå over seg selv» eller «Ikke plass til disken her».
  *Bjørn 13.11.2026; også 15.11.2026 og 29.11.2026 · kode `src/domain/podiumGrips.ts` · test `src/domain/podiumGrips.test.ts`*
- **K15 Fusjon og lenker.** En disk som dras med Velg innen 300 mm fra en annen, legger seg inntil den, flate mot flate,
  med knutepunktene i dens raster og minst 250 felles langs siden. Ved slipp blir de én disk: den som sto stille,
  beholder fargen og plassen, og den som ble dratt, legges på dens knutepunktlinje (20 mm inn, de to flatene blir én
  skjøt). Med «Disk» eller «Podie» i hånden er det det samme (Bjørn 16.11.2026): et klikk eller drag som ender innen
  300 mm fra en annen disk, eller går inntil 250 inn i den, legger seg inntil og blir en del av den, vist før slipp.
  Hver seksjon beholder sin høyde, sine hyller og sine åpne sider, og trinnet bygges etter K12. **Lenker:** en skjøt er
  en rett linje inne i disken der seksjoner møtes; valgt disk viser et lenkeikon midt på hver skjøt. Et klikk bryter
  lenken: den største delen blir stående, de andre blir egne disker med samme farge, flyttet 20 mm ut slik at de står
  flate mot flate. Deler ikke skjøten disken alene: «Skjøten deler ikke disken alene: bryt også skjøten ved siden av».
  Mot en disk som står inntil, vises en brutt lenke, og et klikk lenker dem. To disker inntil hverandre uten lenke er
  to linjer i tilbudet og har plater mot hverandre.
  *Bjørn 13.11.2026; også 16.11.2026 · kode `src/domain/podiumLinks.ts`, `src/ui/editor/plan/pointer/podium.ts` · test `src/domain/podiumLinks.test.ts`*
- **K16 Sider og lysåpninger.** Hver del av omrisset, mellom to knutepunkter, hører til seksjonen bak og er delt i
  lysåpninger av hylleskinnene i seksjonen (K19): en under den nederste skinnen og en over hver; uten hyller er delen én
  lysåpning. Hver lysåpning er plate, åpen eller skyvedør (K17). Plate er standard (K11) og lagres ikke; platen går fra
  skinnen under til skinnen over. Åpen: ingen plate; skinnene og stolpene står, også bunnskinnen når det er den
  nederste lysåpningen (som baksiden på 6560, Bjørn 26.11.2026). Trinnplaten (K12) er alltid plate. **Valget** gjøres
  i skuffen: med hele siden eller en del valgt gjelder det alle lysåpningene i den, et klikk på én lysåpning i risset velger bare
  den. En ny hylle deler en lysåpning i to som begge beholder valget, og en hylle som tas bort slår de to sammen til den
  nederste, som beholder sitt. Valget lagres på seksjonens side, så det følger delen: flytt og roter endrer ingenting,
  et grep som strekker en seksjon strekker valget med, en ny del er plate, og en side som blir innvendig (påbygg, fusjon)
  mister valget. Valget gjelder også mot en vegg eller en annen disk (Bjørn 16.11.2026: siden er utilgjengelig uansett,
  og montøren slipper å bygge om). **Vises:** i planen er en del som er åpen i hele høyden en tynn, lys hårstrek (K8), og
  en del med skyvedør hel strek med dørstreker. Tilbudet sier hvor mange sider som har en åpen lysåpning: «1 åpen side».
  Arbeidsordren tegner hver side som har annet enn plate, hyller bak seg, eller print eller dekal, sett utenfra og
  målsatt som i skuffen («Disker sett utenfra»).
  *Bjørn 13.11.2026 · kode `src/domain/podiumFaces.ts` · test `src/domain/podiumFaces.test.ts`*
- **K17 Skyvedør.** To plater i sporet i skinnen under og skinnen over lysåpningen, i stedet for én plate, like høye som
  platen ville vært. Hver dør er lysåpningen / 2 + 10 (overlapp) + 10 (skinnespor) bred: 500 i lysåpning 960, 375 i 710
  og 250 i 460. En dør skjøvet helt inn i sporet går da fortsatt 10 forbi midten. Den andre døren står rett innenfor den
  første, så de glir forbi hverandre. Skinnene står, også bunnskinnen. Ikke på deler på 250: «Skyvedør går ikke på en
  del på 250». Tid, plassholder: 2 min opp og 1 ned per skyvedør (Bjørn 13.11.2026). Tilbudet sier
  «1 skyvedør», én per lysåpning med dør.
  *Bjørn 13.11.2026 · kode `src/foga/counter.ts` (`doorLeaves`), `src/domain/podiumFaces.ts` (`takesDoor`) · test `src/domain/podiumFaces.test.ts`, `src/calc/podium.test.ts`*
- **K18 Høyde per seksjon.** Høyden på en seksjon som står, endres i skuffen eller med høydegrepet (X14, ett grep for
  alt som tegnes, Bjørn 29.11.2026): i risset grepet «75 cm» på toppen av seksjonen, i 3D et grep på midten av toppen
  av hver seksjon når disken er valgt. Draget snapper til de fire høydene i K12 (Fin og Fri endrer ingenting), vises
  mens det dras, i 3D med høyden ved grepet, og settes når det slippes. Å dra i selve disken, også toppen, flytter den
  alltid. Draget regnes fra skissen ved trykket, så hyller en lavere høyde tok bort, kommer tilbake om toppen dras opp
  igjen før slipp. Valget på delene (K16, K17) står. Hyller i eller over den nye høyden fjernes, og hintet i skuffen
  sier hvor mange.
  *Bjørn 13.11.2026 og 29.11.2026 · kode `src/domain/podiums.ts` (`setSectionHeight`), `src/ui/editor/plan/heightGrips.ts`, `src/ui/editor/plan/podiumDrawer/PodiumElevation.tsx`, `src/ui/editor/scene3d/grips.ts`, `src/ui/editor/scene3d/pointer/drag.ts` · test `src/domain/podiumFaces.test.ts`, `src/ui/editor/plan/heightGrips.test.ts`, `src/ui/editor/scene3d/pointer/drag.test.ts`*
- **K19 Hylle i disk.** En hylle hører til en seksjon og står i CC 250, 500 eller 750, lavere enn seksjonens høyde;
  det er ingen fri høyde. Bygget som midtskinnen i 6560 (K3, K5): fire skinner rundt seksjonen med underkant i
  CC-høyden, 93 på utvendige kanter og 94 mot en naboseksjon, og MDF 6 mm i falsen med overkant 36 over skinnens
  underkant, like stor som toppen. To naboseksjoner med hylle i samme høyde deler 94-skinnen. Skinnen står også der
  delen er åpen eller har skyvedør. Mot en lavere nabo står skinnen over den lave toppen som 93 vendt mot den, og
  trinnplaten deles ved den; i høyde med den lave toppen er 94-en under toppen nok. Hyllene slås av og på i skuffen (for
  seksjonen bak delen, eller alle langs siden) og dras opp og ned i risset med grepet «Hylle 50 cm»: draget snapper til
  CC-høydene og stopper mot en nabohylle og mot toppen. Et grep som legger på seksjoner gir dem hyllene til seksjonen det
  strekker. Tid, plassholder: 1,5 min opp og 1 ned per hylle (som H7, Bjørn 13.11.2026), unntatt hyllen i CC 750 i en
  seksjon som er 500 dyp: den er med i tiden per seksjon (K9), som i 6560. Tilbudet sier «3 hyller». Det lysåpningen
  er (K16) og fargen dens (K6) følger den: en ny hylle deler den i to, og begge halvdelene beholder valget og fargen; tas
  hyllen ut, blir de to til den nederste, som beholder sitt.
  *Bjørn 13.11.2026 og 18.11.2026 · kode `src/foga/counter.ts` (`shelfRails`), `src/domain/podiumShelves.ts` · test `src/domain/podiumShelves.test.ts`, `src/calc/podium.test.ts`*
- **K20 Print og dekal på disk.** På plate og skyvedør, aldri på åpen lysåpning eller trinnplate. Print er heldekkende
  dekal, ikke trykk på platen, og ligger per plate (lysåpning) mellom stolpene og skinnene etter plateregelen (V15):
  kosten hele motivet på én plate, spannet ett bilde over platene på siden som vises, fra første dels venstre stolpe til
  siste dels høyre og fra bunnskinnen til den høyeste toppen. En del valgt i skuffen får ett bilde over platene sine, en
  lysåpning valgt hele motivet. En printet plate har ingen egen farge, og er alle platene printet, får disken
  lagerfargen. En dekal har mål og plass på delen (fra midten av seksjonens side, sett utenfra) og flyttes og skaleres i
  risset som på vegg, holdt innenfor delen. Print med spannet tar bort dekalene på siden, print med kosten dekalene på
  platen, og en dekal tar bort printen. Vist i risset, i planen (en tynn stripe av motivet innenfor ytterkanten) og i 3D. Print prises
  på eget artikkelnummer 8023 «Foliedekor, diskfelt» per m², med målene som kuttes på linjen («2 × 960 × 960 mm»), dekal
  som m² dekal (8020) og en oppstart per print strukket over flere deler (8022).
  *Bjørn 13.11.2026, 18.11.2026 · kode `src/domain/podiumDecor.ts`, `src/calc/lines/decor.ts`, `src/ui/editor/plan/podiumDrawer/paint.ts` · test `src/domain/podiumDecor.test.ts`, `src/ui/editor/plan/podiumDrawer/paint.test.ts`*
- **K22 Standardvarer i Disker og podier.** Det som er tegnet og bygget nøyaktig som en standardvare, *er* den varen:
  katalogpris, kostet som én leid vare (`ITEM.counter` per utvendig mål og høyde), plukket hel som 1 stk, og navnet fra
  katalogen med varianten, uten varenummer: «Bardisk», «Podie 50 × 50, 75 cm». Farge (K6), print og dekal (K20), snudd
  og flyttet endrer ikke varen; alt annet gjør den til spesialbygg (K13).
  **Bardisk 6560:** én seksjon 1000 × 500 c/c, CC 1000, hylle i CC 750 og baksiden åpen i begge lysåpningene, bygget
  som disken på lager (K1–K5), 1320 kr. **Podie 50 × 50 (5450)** (Bjørn 14.11.2026): én tett seksjon 500 × 500 uten
  hylle, hver høyde sin variant med egen pris: 25 cm (CC 250) 5450-4, 50 cm 5450-1, 75 cm 5450-2 og 100 cm 5450-3. Et
  varenummer skifter aldri betydning, så 25 cm, som kom sist, fikk det siste nummeret; katalogen viser dem etter høyde.
  **Pennen** velger etter funksjon (Bjørn 14.11.2026): «Fri» (en seksjon 500 × 500 per klikk, i pennens høyde, så et
  klikk gir et Podie 50 × 50), så én knapp per undergruppe i katalogen som har en standardvare, «Disk» og «Podie», med
  omrisset av varen bak. Bak hver funksjon står varen som sist ble hentet fra katalogen for den, i starten den første
  (for Podie den i høyden Fri har). Et klikk med «Disk» setter disken med fronten mot den åpne siden av standen på tvers
  av den (den nærmeste når begge er åpne, ellers bort fra nærmeste kant); med «Podie» setter det podiet rett, i høyden
  valgt i pillen, som velger varen. Høydene varen ikke finnes i, og «Fin», er grå mens en funksjon er i hånden. Å dra med
  «Podie» tegner fritt i podiets høyde. Å dra med «Disk» tegner en disk bygget som disken i hånden (Bjørn 16.11.2026):
  samme dybde, høyde og hylle og åpen bak i hver seksjon, og den vokser bare i lengden, i steg på 0,5 m (Shift og «Fin»
  endrer ikke steget); blir den 1 m, er den 6560. «Roter» i pillen (tast R på desktop) dreier varen i hånden 90° per
  trykk; knappen er grå for «Fri» og Podie 50 × 50, som er kvadratiske. I Utstyr setter + en vare fra Disker og podier,
  og penselen der legger varen bak sin funksjon og i hånden.
  *Bjørn 13.11.2026; også 14.11.2026 og 16.11.2026 · kode `src/domain/podiumStock.ts`, `src/domain/podiums.ts`, `src/calc/lines/objects.ts`, `src/ui/editor/panel/sections/EquipSection.tsx`, `src/ui/editor/podiumPen.ts`, `src/ui/editor/plan/pointer/podium.ts`, `src/ui/editor/plan/quick/podium.tsx`, `src/ui/editor/useShortcuts.ts` · test `src/domain/podiumStock.test.ts`, `src/domain/podiums.test.ts`, `src/ui/editor/podiumPen.test.ts`*
- **K23 Disk over fotplate.** En disk som står over en fotplate (750 under vegg og takdragerstolpe, S2 og T12, eller
  740/730 under frittstående tekstilvegg, X8), også en standardvare (K22), får en innsats 700 uten settskrue i midtrøret
  på hver stolpe (alle profilene i 90-serien har midtrør). Innsatsen bygger om lag 7 mm, så bunnskinnene går fri av
  platen på 5 mm. En stolpe som står på selve platen får ingen; den står da om lag 2 mm lavere, og det er greit.
  Fotplaten blokkerer ikke disken. Prisen er den samme, også for 6560; innsatsene er i kostnaden og plukkes under Disker
  på arbeidsordren. En disk som ikke står over en plate kan settes på innsats i skuffen (bryteren Innsats 700 ved
  høyden), så den blir like høy som diskene over en plate (Bjørn 16.11.2026). I 3D står disken 7 mm opp på en svart
  kloss 20 × 20 × 7 mm under hver stolpe med innsats.
  *Bjørn 16.11.2026 · `RECIPES.counter.insert` · kode `src/domain/counters.ts`, `src/calc/context.ts`, `src/calc/textile/free.ts`, `src/calc/lines/objects.ts`, `src/calc/bom/engine.ts`, `src/ui/editor/scene3d/build/counter.ts`, `src/ui/editor/plan/podiumDrawer/PodiumDrawer.tsx` · test `src/calc/counterInserts.test.ts`*
- **K24 Tekstilvegg utenpå disk.** En disk og en vegg er samme byggesystem (Flex), så en tekstilramme monteres på en
  disk som på en vegg, mot diskens Flex-flate (X1, X13). Plassen alene skiller den ikke fra en frittstående ramme
  inntil disken (K23), så rammen husker disken sin (`Textile.counter`): den er montert bare når den har en disk og står
  mot en lukket side av den. En ramme tegnet frittstående er fri, også helt inntil en disk (fotplater, duk på begge
  sider, disken på innsats). «Løsne» i pillen og skuffen gjør en ramme på disk fri der den står (Bjørn 5.12.2026). Diskens flate står 10 mm ut
  fra nodelinjen (vegg 20 mm), så rammen står med midten 30 mm ut. Pennen på en diskside (innen 300 mm utenfor eller
  250 mm innenfor) setter rammer langs hele siden; de flyttes, snus og fjernes med disken, og en ramme som fjernes, er
  borte til pennen setter den igjen. Rammer følger bare disken de husker; åpnes siden eller fjernes disken, faller
  rammen bort (den blir ikke fri av seg selv, for da fikk den fotplater midt i disken).
  - *Lengde:* rammen ligger i flukt med disken, 1020 per meter (kapp, X9, med kapptillegg). Den er like høy som disken
    (ytterhøyde, CC + 40), én ramme per høyde: der høyden skifter, deles den på noden, butt mot butt.
  - *Åpninger:* en åpen side eller skyvedør er en åpning rammen ikke kan stå over (K5); rammen slutter i flukt med
    stolpekanten (node ± 20). En side som bare er åpen, får ingen ramme.
  - *Hjørner:* rammene ligger utenpå (ikke 92LTX; et «perfect-corner»-hjørne er en egen disk senere). Over et hjørne
    ligger den lengste rammen (fronten) utenpå kortsidens ramme, og ved like sider fronten; rammen utenpå går 40 mm forbi
    hvert hjørne med tekstil, så den dekker den andres kant.
  - *Kobling:* rammen sikres mot velt ved å kobles til disken med bruer (Bjørn 6.12.2026). Delene rammen dekker, står
    uten plater, så kanalene i bunnskinnen 92 (opp) og toppskinnen 93 (ned) er tomme og ligger parallelt med og i flukt
    med de indre kanalene i rammens bunn- og toppskinne (43TX). En bru er 01 kappet til 60 mm (40 over 43TX og 20 over
    diskens skinne), lagt med ryggen mot profilene på tvers av dem, med hull Ø6 20 mm inn over 43TX-kanalen og 10 mm
    inn over diskens kanal, en skrue M5 × 10 (uten art.nr.) og en 503 i hver. To bruer per punkt, én nede og én oppe,
    like mange punkter som fotplatene etter samme regel (minst 2, høyst 3 m mellom, X8). Bruen plukkes hel med skruer
    og muttere («Bru 01, 60 mm»); kosten er 01-en og de to 503. Rammen har ingen fotplater; den står på gulvet, eller
    7 mm opp der disken står på innsats (K23). Bare utsiden er synlig, så den har én tekstil.
  - *Åpnet for kobling, ikke åpen side:* en side uten plater fordi en ramme står der, er ikke en åpen side (K16). Den
    lagres ikke på disken, men leses av rammen: stolper og skinner er som på en lukket side, platene plukkes, prises og
    tegnes ikke i 3D, og tas rammen av, er siden lukket igjen med fargen den hadde. En side som er valgt åpen, for
    eksempel baksiden på en 6560 som bemannet skranke med hylle og oppbevaring, tar ikke ramme («Siden er åpen …»).
  - *Dratt inn på disken:* en frittstående tekstilvegg som dras parallelt med en lukket side av disken og kommer
    innenfor magneten (M4, X13), monteres på disken når den slippes. Bare draget av tekstilveggen gjør det: flyttes
    disken inntil en frittstående tekstilvegg, står den fortsatt fritt. Rammen tar diskens mål: den dekker de lukkede
    strekningene den overlapper, like høy som disken og én per høyde, som om pennen hadde satt den (Bjørn 6.12.2026).
    Siden som vender ut, beholder duk og motiv, og siden mot disken huskes. Er målene endret, sier meldingen det, for
    eksempel «Montert på disken: 1 020 × 1 040, var 2 000 × 2 540». «Løsne» gjør den fri med diskens mål, slik en
    ramme tatt av en vegg spenner det den gjorde der. En side som er åpen der den slippes, eller som har ramme fra før,
    tar den ikke.
  - *Tilbud og tegning:* samme tekstilvegg og samme linje per størrelse («på disk»), samme skuff uten mål og grep (målene
    er diskens). En 6560 med tekstil er fortsatt 6560, med en linje for tekstilen.
  - *Bak rammen:* en del av disken som en ramme dekker (overlapper mer enn rammen
    noen gang går forbi en node), tar ikke print eller dekal (K20),
    som et felt bak en tekstilvegg på vegg: spann, kost og «+ Dekal» hopper over den, og skuffen sier «Delen er dekket av en
    tekstilvegg og står uten plater». Print og dekaler som lå der, tas bort når rammen settes på. Platens farge huskes til
    rammen tas av (se over). Diskens
    skuff og «Disker sett utenfra» på arbeidsordren tegner rammen utenpå platene, med duken og motivet som vender ut
    (Bjørn 6.12.2026).
  *Bjørn 5.12.2026 · `RECIPES.textileFrame.counter`, `COUNTER_FACE` · kode `src/domain/flexFaces.ts` (`counterFaces`), `src/domain/textile/onCounter.ts`, `src/domain/textile/mounts.ts`, `src/calc/textile/free.ts` (`counterFrames`), `src/ui/editor/edits.ts`, `src/ui/editor/plan/FreeTextileDrawer.tsx`, `src/ui/editor/plan/pill/textile.tsx`, `src/ui/editor/scene3d/build/textile.ts`, `src/domain/podiumDecor.ts` (`clearFramedDecor`), `src/domain/textile/mount.ts` (`counterMountDrag`), `src/ui/editor/plan/podiumDrawer/podiumView.ts` (`elevationFrames`) · test `src/domain/textile/onCounter.test.ts`, `src/calc/textile/counterFrame.test.ts`, `src/ui/editor/counterTextile.test.ts`, `src/ui/editor/counterFrameDecor.test.ts`, `src/domain/textile/counterMount.test.ts`*

## P · Plukkliste og arbeidsordre

- **P1 Ferdige enheter.** Det som lagres ferdig montert, plukkes som stk: stolpe 94 med fot eller uten fot, fotplate 750
  med 795, topp- og bunnskinne med 600, takdrager per lengde med 600, støttestag 90 med 600, dørblad og skjøt 94 × 80
  med 609 eller 600, og krok 01 enveis eller toveis med M5 og 503.
  *Bjørn 31.10.2026 · kode `src/calc/bom/engine.ts` · test `src/calc/bom/engine.test.ts`*
- **P2 Løse deler.** Uten ferdig enhet plukkes delene: 43TX per kappelengde, 92LTX, 617, 609, 604, 520, 740 og 730.
  *Bjørn 31.10.2026 · kode `src/calc/bom/engine.ts` · test `src/calc/freeFrames.test.ts`*
- **P3 Faktisk antall.** Plukklisten teller artiklene i tegningen (moduler som møtes deler stolpe), ikke det salgsproduktet
  regner med per meter.
  *Bjørn 31.10.2026 · kode `src/calc/bom/fromVariant.ts` · test `src/calc/calc.test.ts`*
- **P4 Arbeidsordre.** Arbeidsordren er plukklisten montøren får: uten art.nr. for Foga-deler og uten bestanddelene i
  ferdige enheter. Den egne siden Plukkliste er fjernet (Bjørn 8.11.2026).
  *Bjørn 2.11.2026 · kode `src/ui/pages/workorder/WorkOrderPage.tsx` · test `src/calc/bom/engine.test.ts`*

## B · Hvem bygger

- **B1 Arrangørens standvegger.** Betaler arrangøren standveggene, bygger arrangøren dem og standard takdragerne (med
  stolpene bare de trenger, og støttedragerne). De er da ute av utstillerens tilbud, plukkliste og arbeidsordre. En
  stolpe i arrangørens standvegg er arrangørens, også når en innervegg står inntil. Detaljer i [vegger.md](vegger.md).
  *Bjørn 31.10.2026 · kode `src/calc/context.ts` · test `src/calc/beams/supportBeams.test.ts`*
- **B2 Alltid utstillerens.** Innvendige takdragere, fotplater (også under arrangørens vegger), skjøt over tekstilvegg,
  platebytte i en standvegg, forhøyning av vegg (V22) og vaier (S9) bygges og betales av utstilleren. En øy uten standvegger: utstilleren betaler takdragerne.
  *Bjørn 31.10.2026, 1.11.2026 og 6.11.2026 · kode `src/calc/context.ts`, `src/calc/lines/beams.ts` · test `src/calc/beams/innerBeams.test.ts`*

## N · Nabo

- **N1 Nabogodkjenning.** Messehusets regel: alt som er høyere enn standardveggen (2540), en hevet vegg (V18) eller
  en høy tekstilvegg (X14, også på fotplater, X18) eller en høy tekstildør (X21, blad og overstykke må begge være hvite mot naboen), og som står nærmere enn 1000 mm fra en standgrense mot en nabo og parallelt med den,
  krever godkjenning fra naboen, og siden mot naboen skal være nøytral. Nabogrensene er standens sider som ikke
  ligger mot gangen; en øy har ingen. Avstanden måles fra nærmeste kant (stolpens eller rammens flate) til grensen
  (`rules.neighbour.distance`). En vegg på tvers av grensen er ikke parallell, og enden teller ikke. Bare det naboen
  ser, må være nøytralt: hvit tekstil, systemvegg eller en slett plate i arrangørens farge, uten annen farge, print
  eller dekal om ikke annet er avtalt med naboen. Et farget øvre felt får arrangørens plate rygg i rygg mot naboen (V20)
  og er derfor nøytralt; print og dekal på den siden er det ikke. En hevet systemvegg er nøytral og er ofte grunnen til at en vegg
  heves; hvit duk er også nøytral, men ofte dyrere. En tekstilramme som når over veggen sin, viser baksiden mot
  naboen og er ikke nøytral før veggen er hevet like høyt; da skjuler veggen den. Godkjenningen faller ikke bort med
  en nøytral side (Bjørn 28.11.2026). Pillen sier bare «nabogodkjenning» (den deler raden med paletten),
  hintet i veggskuffen og i skuffen for frittstående tekstil hele grunnen, «Krever godkjenning fra nabo» (og «nøytral side mot naboen» når den ikke er det), og
  tilbudet har det under forutsetningene.
  **Print mot naboen sperres** (Bjørn 28.11.2026): nærmere grensen enn avstanden får siden naboen ser, ikke print eller
  dekal; veggen eller tekstilen må stå minst 1 m inn for det. Øvre felt mot naboen tar ikke print eller dekal
  (`facesNeighbour`, sperret i `foilBlocked`, så det som lå der, tas bort når veggen heves eller flyttes inn). En tekstilside
  naboen ser, blir hvit duk av seg selv, også når den heves, flyttes eller tegnes dit (`whiteToNeighbour`, i `settle`),
  men ikke en side uten duk (X20, Bjørn 16.12.2026: den forblir uten og er ikke nøytral, brukeren velger);
  motivet huskes og kommer tilbake med print når den står lenger inn. En toast sier hva som ble gjort (`editNote`).
  Farge på øvre felt løses fortsatt med arrangørens plate rygg i rygg (V20). Baksiden av en ramme over veggen sin
  løses ved å heve veggen (X15).
  *Bjørn 28.11.2026; også 16.12.2026 · `rules.neighbour` · kode `src/domain/neighbour.ts`, `src/domain/decor.ts`, `src/ui/editor/edits.ts`, `src/ui/editor/plan/pill/wall.tsx`, `src/ui/editor/plan/WallDrawer.tsx`, `src/ui/editor/plan/FreeTextileDrawer.tsx`, `src/ui/pages/quote/QuotePage.tsx` · test `src/domain/neighbour.test.ts`, `src/ui/editor/edits.test.ts`*
