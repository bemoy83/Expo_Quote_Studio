# Pille og skuff: valgt objekt på tegneflaten

Låst av Bjørn 5.11.2026. Bestilling til implementering. Begreper: [vegger.md](vegger.md), hvor koden ligger:
[kodekart.md](kodekart.md), tegnspråket: [arbeidstegning.md](arbeidstegning.md).

Prøvd ut i mockupen «Standskisse v8 · pille for alt» (og veggverktøyet fra v7) i Claude Design. Bildene i
[pille-og-skuff/](pille-og-skuff/) er fasit for oppførsel og innhold. Mockupens kode ligger i
[pille-og-skuff/referanse/](pille-og-skuff/referanse/) som oppslag. Den er skrevet mot mockupens egen modell og skal
**ikke** kopieres inn.

| Bilde | Viser |
| --- | --- |
| [1-piller.png](pille-og-skuff/1-piller.png) | Pillen for vegg, møbel (rotert), frittstående tekstil og dør |
| [2-skuff.png](pille-og-skuff/2-skuff.png) | Skuffen i detalj og kompakt, med planen som kart over |
| [3-farge-med-verktoy.png](pille-og-skuff/3-farge-med-verktoy.png) | Veggverktøyet farger plater som finnes |

## Formål

Brukeren skal gjøre det meste rett på tegneflaten. **Pillen** gir rask tilgang til enkle grep på det som er valgt.
**Skuffen** er for detaljstyring, og når den åpnes, er veggrisset arbeidsflaten.

## Slik er det i dag

- Et valg i Velg åpner skuffen med en gang (`editor/plan/Drawers.tsx`). Vegg, dør, tekstil og dekal går til `WallDrawer`,
  frittstående tekstil til `FreeTextileDrawer`, og engangsteppe til `CarpetDrawer`.
- Møbel, rom og innvendig takdrager har ingen pille og ingen skuff. Bare markering i planen og Delete
  (`deleteSelection` i `editor/plan/selection.ts`).
- Kolonnen i skuffene står stille (Bjørn 17.11.2026, som i diskskuffen): ingen hjelpeavsnitt som kommer og går. Grunner
  og forklaringer («Feltet kan ikke ta hylle», «Dekker hele platen», «Fargen gjelder platen på begge sider», kundens duk,
  hyllevarsler) står først i hintlinja, eller kort i tittelraden. Seksjonene står i grupper i byggeorden med tynn strek
  (`.set-rule`): det som er valgt · Profilering, ramme · duk, hylle · feltet, dør · miniplan.
- **Én zoomregel for alle skuffer** (Bjørn 5.12.2026, `frame` i `wallDrawer/elevationMeasure.ts`): det som vises,
  fyller tegningens høyde, med mindre bredden setter grensen (en lang vegg står da lavere, uten rulling). Gulvet står
  alltid på samme sted, nederst over målekjedene, og overskriften står over det som vises. Mens en høyde dras, zoomer
  tegningen ut når toppen går opp og inn når den går ned, med gulvet stille, så ingenting hopper når man slipper.
  «Det som vises» er veggen med hevingen og vaierrommet, tekstilveggen med vaierrommet, og hele disken (lengste side,
  høyeste seksjon, også den som dras, `counterFrame`).
- Hver skuff kan ha sin egen grense oppå regelen, minste høyde som vises (`minView`, `MIN_VIEW`): vegg- og
  tekstilskuffen 2540, Disker og podier 1040, så en podie på 290 står lavt i en tegning som en disk, ikke fyller
  skuffen. Arbeidsordren har ingen grense. Største høyde er ikke bygget; den hører til på samme sted.
- Én målestokk per vegg: veggrisset gir plass til alt som står på veggen, på begge sider (`steady` i `frame`), så
  risset ikke endrer størrelse når noe velges, en malerpensel tas fram eller siden snus.
- Skuffen er fast 270 px høy (`.wall-drawer.drawer3` i `styles/app.css`).
- Hva et trykk velger, står i `editor/plan/pointer/select.ts`. Valget skjer når man slipper.

## Klikkregler

| Hva man gjør | Hva som skjer |
| --- | --- |
| Klikk på et objekt | Objektet velges og pillen vises med en gang. Skuffen åpnes **ikke** |
| Nytt klikk på samme objekt | Valget fjernes, og pillen lukkes med en gang (Bjørn 6.11.2026). Med skuffen åpen blir valget stående |
| Dobbeltklikk | Er bare to klikk og gjør det samme som ett. Planen har ikke dobbeltklikk (Bjørn 5.11.2026, se under) |
| Klikk på et annet objekt | Valget og pillen bytter |
| Klikk på en vegg med tekstilvegg | Midten av veggen (veggen slik den er tegnet, minst 10 skjermpunkter bred) velger veggen, stripen utenfor hver side velger tekstilen der, bare på tekstilens egen side: bak en standvegg velges veggen (`hits.onWallBand`, `inFrontOf`, Bjørn 6.11.2026) |
| Pek (PC) eller hold (iPad) i Velg | Det et klikk ville valgt får en svak skygge av blekk i sin egen bredde (`layers/PickLayer.tsx`), ikke det som alt er valgt: vegg, tekstil, frittstående tekstil, dør og forheng (feltet), innvendig takdrager, møbel, rom og engangsteppe (banen eller hele fyllet) |
| Klikk på tomt gulv eller utenfor standen | Valget fjernes |
| Dra et valgt objekt | Flytter som i dag. Et drag fjerner aldri valget. Et klikk er et trykk og slipp uten flytting (samme grense som `moved` i dra-typene) |
| Esc | Fjerner valget |

## Pillen

Én komponent (`editor/plan/pill/SelectionPill.tsx`, innholdet per type i `editor/plan/pill/`), med samme oppbygning for alt:

`navn og mål` · farge eller motiv · roter (der det gir mening) · **Detaljer** (åpner skuffen) · fjern. Knapper med et
ikon som ikke sier seg selv har tekst ved siden av (lag, Detaljer, Fyll ledig vegg); papirkurven står alene

- **Plassering:** over objektet, eller under når det ikke er plass over. Den står aldri over et mål eller over selve
  valget. For vegger står den på motsatt side av modulkjeden (`docs/arbeidstegning.md`, A5: kjeden står mot standens
  midtpunkt, så pillen står bort fra det). Posisjonen regnes fra modellkoordinater til skjermen med samme
  `getScreenCTM` som planen bruker.
- **Skjules** mens man drar, mens skuffen er åpen, og når et annet verktøy enn Velg er i hånden.
- **Også i 3D** (Bjørn 15.11.2026): samme pille og samme klikkregler. Et klikk i 3D åpner ikke lenger skuffen, så dra og grep
  avbrytes ikke. Pillen står over det valgte slik det ligger på skjermen (boksen rundt de valgte flatene, `editor/scene3d/pill.ts`),
  ellers under, og skjules mens man drar, bruker et grep eller snur kameraet.
- **Stil:** som `QuickPicks` og de flytende linjene ellers. Panelfarge, `--pop`-skygge, radius 10, knapper 30 px,
  skillestreker. Lucide-ikoner.
- **Ingen flytt-knapp.** Dra finnes allerede.

### Innhold per valg

Kolonnen «Finnes» sier hvor funksjonen ligger i dag. **Ny** betyr at den må lages.

| Valg | Navn og mål | Farge eller motiv | Roter | Detaljer | Fjern | Finnes |
| --- | --- | --- | --- | --- | --- | --- |
| Vegg (innervegg, også rundt et rom) | «Innervegg · 3 m» | Med tekstilvegg på veggen først en lagknapp (`layerSwitch`) med ikon og hvor den går («Tekstil», «Tekstil mot front», «Vegg»), som går rundt veggen og tekstilen på hver side. RAL for hele veggen. «Tekstilvegg» legger til på ledig flate når siden ikke har noen. «Grafikk» åpner motivlisten. En innervegg har Flytt (Fin), Roter og Løsne, de samme som en frittstående tekstilvegg (`MoveTools`) | 90° om midten med det den er koblet til (M6) | Veggskuff | ✓ | `setWallPlate` (`domain/edit.ts`), `addTextile`/`fillTextile`, `ColourPanel` |
| Standvegg | «Bak · standvegg · 6 m» | Som over (platebytte) | – | Veggskuff | – (låst) | som over |
| Tekstil på vegg | «Tekstilvegg · 4,00 × 2,50 m» | Lagknappen som over, motiv, «Fyll ledig vegg» når den ikke fyller, og «Løsne», som tar den av veggen så den står fritt rett foran (X13: montert er en kobling) | – | Veggskuff på tekstilen: Mål (med «Hev veggen» over veggens topp, X15) og duk, i foten «Fyll ledig vegg», hjørnene og «Løsne» (`TextileActions`) | ✓ | `updateTextile` (`domain/textile/inFrame.ts`), `TextileSettings`, `TextileActions` |
| Dekal | «Dekal · 1,40 m» | Motiv | – | Veggskuff på dekalen | ✓ | `updateFoil`, `FoilPanel` |
| Frittstående tekstil | «T1 · 2 000 × 2 500» | Motiv på siden som ble klikket (`face` i valget), så Roter og Løsne som innerveggen (`MoveTools` i `editor/plan/pill/parts.tsx`, Bjørn 21.11.2026). Tekstilveggen flyttes alltid i 250 (M2). En kappet ramme får «kapp» i navnet og nærmeste standardlengde på hver side med kroner på tilbudet (`StandardLengths`, X9). Til slutt «Fin» og «Fri» for hvordan endene dras (`TextileSteps`, X9), også på en ramme på vegg | 90° om midten | `FreeTextileDrawer`, med Roter og Løsne i foten (`TextileActions`); standardlengdene bare i pillen | ✓ | `updateFace` (`domain/textile/free.ts`) |
| Dør, forheng | «Dør med lås · 960» | Dør eller forheng, snu slag, snu hengsel (bare dør), farge på dørbladet | – | Veggskuff med døren: type, slag og miniplan, forhengets stoff; klikk på overstykket eller dørbladet i risset gir den flatens farge og profilering (`DoorSurfacePanel`) | ✓ | `DoorPanel`, `DoorSurfacePanel` (`editor/plan/wallDrawer/panels.tsx`) med `flipSwing` og snu hengsel i `domain/doors.ts`, farge og print i `domain/paint.ts` og `printDoorPart` |
| Tekstildør | «Tekstildør · TD1 · i tekstilvegg · side A» (rommets navn eller «frittstående» i stedet) | Motivet på siden som ble klikket, for hele døren (`face` i valget, også i 3D), snu slag (bare når den andre siden er fri, D7), snu hengsel | 90°: med veggens gruppe, alene om midten | `TextileDoorDrawer`: Høyde (og høydegrepet i risset og i 3D), mål og standardsett, Slag, Duk på siden som vises (hele døren, eller bladet eller overstykket valgt i tegningen, `doorSurface`), Side A/B, «Hele døren» og Roter i foten; døren sett forfra med karmer, hengsler og egne 194 | ✓ (gjør om til tekstilvegg) | `textileDoorPill` (`editor/plan/pill/door.tsx`), `updateDoorFace` (`domain/textile/doorDecor.ts`), `flipTextileDoor`/`flipTextileHinge`, `removeTextileDoor` (`domain/textile/door.ts`), `turnTextileDoor` (`editor/plan/turn.ts`) |
| Disk fra Disker og podier | «Disk · 1 520 × 1 020 · H 1 040», en standarddisk «Bardisk 6560» (K22) | Platefarge for hele disken (K6), plater med print står | 90° | `PodiumDrawer` (trinn 2): én side om gangen sett utenfra, «Sider og hyller» i byggeorden, i tre grupper med strek mellom (siden: hva delen eller lysåpningen er · seksjonene bak: høyde, så hyller · hele disken: Innsats 700, K16–K19, K23) og «Farge og profilering» som veggskuffen (Bjørn 18.11.2026): uten noe valgt «Hele siden» med malerspann (siden som vises) og malerkost (én plate om gangen, dra over flere), fargen eller Print i paletten er pennen og tar opp spannet; med en del eller lysåpning valgt virker paletten på den med en gang, og spann eller kost slipper valget. Hver lysåpning er en plate med egen farge, skyvedøren én flate (K6); «Dekal» som alltid står, motivhylla med + Dekal i detalj, K20; ingen hjelpeavsnitt i kolonnen, så den står stille: grunnene står i hintlinja. Kartet som velger side står fast (148 × 116 px) øverst til venstre i risset, bare i detalj, og risset viker til høyre eller ned, det som gir størst tegning. Alle sidene av en disk tegnes i én målestokk (lengste side, høyeste seksjon: `counterFrame`, minst 1040 høyt), så en kort side blir smal, ikke større; et klikk i risset velger lysåpningen, toppen av en seksjon og en hylle dras i risset; et klikk på disken i planen velger siden nærmest | ✓ | `setPodiumLight` (`domain/podiumFaces.ts`), `editor/plan/podiumDrawer/` |
| Møbel | Produktnavn og mål | Fargevariant (de andre variantene av samme produkt i katalogen) | **Ny:** 90° | – | ✓ | **Ny:** bytt variant. `PlacedObject.rot` finnes |
| Rom (alle profiler, R1) | «Bakrom · 2 × 2 m» | Navnet: Bakrom, Lager, Møterom; Fin (Flex-dør) eller Fin og Fri (tekstildør) | – | – | ✓ (veggene bare rommet har, R4) | `roomPill` (`editor/plan/pill/objects.tsx`), `nameRoom`, `removeRoom` (`domain/rooms.ts`) |
| Innvendig takdrager | «Takdrager · 3 500» | «Fin»: dra på tvers i 50 mm-steg (Shift + dra på desktop, T15); samme Fin-bryter som pennene og de andre pillene | – | – | ✓ | `removeInnerBeam` |
| Engangsteppe | «Bane 2 · 6 000» | Snu (som R) | – | `CarpetDrawer` | ✓ | `rotateLane`, `removeLane`/`removeFill` |

Delete og Backspace fjerner valget som i dag (`deleteSelection`). R roterer valgt møbel, innervegg eller frittstående tekstil (`turnPart` i `editor/plan/turn.ts`, samme for vegg og tekstil). I 3D dras en frittstående tekstilvegg som i planen (`dragFreeTextile` i `ui/editor/drag.ts`, delt av plan og 3D): med gruppen sin i 250, Alt eller Løsne flytter den alene og forbi magneten, og parallelt innenfor 300 mm av en systemvegg monteres den (X13). Innerveggen i 3D tar også Løsne og Alt.
R på en bane snur den, som i dag.

### Rotering (ny)

- **Møbel:** `rot` øker med 90 (0, 90, 180, 270). `footprintBox` og 3D (`editor/scene3d/build/objects.ts`) bruker allerede
  `rot`. Etter rotering kjøres samme plassering som etter et drag (`settleObject`). Går det ikke, roteres det ikke, og
  hintet sier hvorfor. Markeringen rundt møbelet skal følge rotasjonen. Rotergrepet (Bjørn 15.11.2026) dreier i
  90°-steg, 15° med Shift eller Fin (`rotateObject(v, ctx, id, by)`); planen tegner møbelet dreid, og `footprintBox`
  er boksen rundt det dreide fotavtrykket, så kollisjon og plassering er som før, bare litt romsligere mellom kvartene.
- **Frittstående tekstil:** **ny** `rotateFreeTextile(v, rules, id)` i `domain/textile/free.ts`. Den dreier `from`/`to`
  90° om midtpunktet, på tegnerutenettet, og holder veggen innenfor standen. Gyldigheten sjekkes med de samme reglene
  som når veggen tegnes (`addFreeTextile`). Går det ikke, roteres den ikke, og hintet sier hvorfor. Sidene A og B
  følger veggen. Fotplatene regnes på nytt av kalkylen som vanlig.
- Egne enhetstester for begge, ved siden av `domain/textile/free.test.ts` og `objects`-testene.

### Bytt variant på møbel (ny)

**Ny** `setObjectProduct(v, ctx, id, product)` i `domain/objects.ts`. Den bytter `product` til en annen variant av
samme produkt og beholder plass og `rot`. Er den nye varianten større, kjøres `settleObject`.

## Hurtigvalget etter funksjon

Bjørn 14.11.2026, først i Disker og podier (K22). Hurtigvalget over verktøylinjen er pennen i hånden og hvordan den er
stilt inn: et kjapt prisoverslag, ikke et vareutvalg. Katalogen er stedet for spesifikke valg, og valgene er
funksjoner, ikke artikler.

| Plass i hurtigvalget | Innhold |
| --- | --- |
| Navn | Det som er i hånden: varens navn og mål («Bardisk · 1 020 × 520»), eller «Fri fasong» |
| Hva | «Fri», så én knapp per funksjon (undergruppe med standardvare) med omrisset av varen bak og entallsnavnet |
| Utseende | Farger og fyll |
| Mål | Høyde og «Fin» |
| «…» | Katalogen i venstre skinne, på verktøyets fane. Aldri en egen modal eller meny ved pillen |

- Bak hver funksjon står én vare: den som sist ble hentet fra katalogen for den, i starten katalogens første.
  Penselen på en rad i katalogen legger varen bak sin funksjon og i hånden, og lyser på raden bak funksjonen i hånden.
- Varen vises som omriss sett ovenfra (`editor/plan/quick/StockOutline.tsx`), aldri som varenummer.
- Rekkefølgen er lik for alle verktøy (Bjørn 14.11.2026): **I hånden · Pensel · Farge · Tilpasset · Alle («…»)**.
  Tilpasset viser variantene og innstillingene til varen i hånden: høyden på podiet, dør eller forheng.
- Grå eller skjult: grå (`QBtn disabled`) betyr at verktøyet har innstillingen, men den gjelder ikke
  varen i hånden nå. Den står der den pleier. Skjult betyr at varen aldri har den, som farge på en takdrager.
- Knappene bruker kortnavnet fra produktlisten (kolonnen Kortnavn, `shortName` i `catalog/lookup.ts`); tomt gir fullt
  navn. Navnelappen (hold på iPad) har fullt navn og hva funksjonen er til.
- Funksjonene er undergruppene i katalogen; navnet er navnet på produktet bygget på stedet i undergruppen («Disk»,
  «Podie»), så alle navn kommer fra produktlisten, og `does` i `catalog/groups.ts`; logikken i `ui/editor/podiumPen.ts`.
  Samme mønster kan senere gi «Ståbord», «Barkrakker» osv. for møbler.

### Flex

Verktøyet heter Flex (Bjørn 6.12.2026), tast S: systemvegger, dør og forheng, takdragere og bakrom.

- Pensel: **Vegg**, **Dør** og **Takdrager**. Dør setter bare dører og forheng i systemvegger; tekstildøren har sin
  penn i Fabric. Dør-knappen står for åpningen sist i hånden og heter som den: velges
  Forheng under Tilpasset, viser og heter knappen Forheng (`ui/editor/wallPen.ts`, husket i `picks.wall`).
- Farge gjelder varen i hånden: platen på veggen og dørbladet i veggfargene (RAL), forhenget i sine stoffarger sort,
  grå og blå (Bjørn 14.11.2026; `fabrics` på produktet, første er standard). En farge velger aldri vegg. Fyll fyller
  alle vegger, alle dørblad eller alle forheng, etter det som er i hånden. Takdrager har ingen farge, så fargene skjules.
  Forhengets farge står på linjen i kalkyle og tilbud («Forheng med overstykke · sort»).
- Tilpasset: Dør eller Forheng, bare med en åpning i hånden. Bakrom er en handling til slutt.

### Gulv

- Pensel: én knapp per gulvtype (*Fliser · Engangsteppe · Vinyl*, kortnavnet) med fargen sist i hånden bak seg
  (`picks.floor`). Farge: gulvtypens farger og Fyll. Tilpasset: flisstørrelsen; ingen for engangsteppe, som har én
  kost og der motoren legger banene.

### Møbel

- Pensel: én knapp per møbelsett i katalogen (Møte, Lounge, Mingle; kortnavnet). Møte = bord 5221 120 × 60 og 4 konferansestoler med settet sett ovenfra, og
  **Enkelt** med møbelet bak seg. Tilpasset med Enkelt i hånden velger hvilket møbel (`ui/editor/furniturePen.ts`).
- Et sett (`set` på produktet, undergruppe Møbelgrupper) settes ut som sine møbler med felles `set` på hvert møbel.
  Hvert møbel er sin egen linje i kalkyle og tilbud; settets pris i produktlisten er summen.
- Satt ut flyttes, roteres og slettes settet samlet (Bjørn 14.11.2026): Velg på ett møbel gir glorie på hele settet,
  og møblene i settet kolliderer ikke med hverandre. **Løsne** i pillen tar ett møbel ut. Et løst møbel som slippes
  innen 300 mm fra et sett, blir med i det (som disker kobles, K15). Tøm fjerner bare møbelet det peker på.
- Mål på konferansestol, sofa og kafébord er anslag til de er målt.

### Pennene ser like ut

- Pensel-knappene i alle piller er svarte når pennen er i hånden, slik verktøyene i docken er (Bjørn 14.11.2026:
  «alle penner like»). Innstillinger (høyde, Fin, Dør/Forheng under Tilpasset, flisstørrelse) bruker `--chosen`.

### I hånden

- Hodet i hver pille er varen pennen tegner, med navn fra produktlisten slik kalkylen og tilbudet bruker det, og én
  linje under: pris per enhet, eller det som bestemmer varen (farge, motiv, mål). Samme funksjon for alle (`penName`).

### Fabric

Eget verktøy for tekstilveggene i 43TX (Bjørn 6.12.2026), tast T, ved siden av Flex (systemvegger) i docken.

- Pensel: **Tekstilvegg** (8000) og **Tekstildør** (8050, X21), hver sin penn.
- Farge: grafikken tekstilveggen trykkes med, de nyeste motivene og opplasting, bare med Tekstilvegg i hånden. Et
  klikk på en tekstilvegg trykker den. Uten motiv tegnes den uten.
- Tilpasset: høyden (standardhøydene, pennen husker siste: X14, X18) for Tekstilvegg, og «Fin» og «Fri» for begge
  (X9: Fin standardlengder som Shift, Fri fri lengde som Alt; døra i hele meter, Fin 250, Fri 10 mm).
- «…» åpner Profilering i venstre skinne, der tekstilveggene står inntil videre (Bjørn 6.12.2026).

### Profilering

- Pensel: én penn per produkt (Bjørn 14.11.2026: helt ulike produkter, det eneste de har felles er grafikken):
  **Print** (8021, hele veggfeltet i folie) og **Dekal** (8020), med kortnavnet fra produktlisten. Tast P. Tekstil har
  sitt eget verktøy, Fabric (Bjørn 6.12.2026).
- Farge: grafikken, de nyeste motivene og opplasting. Motivet havner på pennen i hånden, aldri en annen penn. Når du
  bytter penn, følger motivet med.
- Print og Dekal virker bare på veggfelt. På en tekstilvegg sier pillen at du skal bruke Tekstilvegg i Fabric. Print med
  samme motiv som feltet har fra før, gjør ingenting.
- Et motiv valgt i panelet eller lastet opp går på pennen i hånden, ellers den siste i Profilering eller Fabric
  (`withMotif` i `ui/editor/profilePen.ts`).

### Hyller

- Pensel: **Hylle** (6311, kortnavnet). Heng er ikke bygget ([ikke-bygget.md](ikke-bygget.md)).

## Skuffen

### Når den åpnes

- **Detaljer** i pillen.
- **Ikke dobbeltklikk** (Bjørn 5.11.2026). Første utgave hadde dobbeltklikk. For at pillen ikke skulle blinke, ventet
  den da 200 ms etter klikket, og et nytt klikk slapp valget først etter 200 ms. I bruk føltes pillen treg, og den
  kom fram selv ved dobbeltklikk. Dobbeltklikk er derfor fjernet. Pillen vises med en gang, og det finnes ingen ventetid i klikkreglene.
  Først beholdt et nytt klikk på det samme valget. 6.11.2026 ville Bjørn ha tilbake at et nytt klikk lukker pillen.
  Uten dobbeltklikk trengs ingen ventetid for det, men et raskt dobbeltklikk blir nå velg og slipp.
- Skuffen åpnes ikke lenger av et vanlig valg. `Drawers.tsx` må styres av en egen tilstand, for eksempel
  `drawer: 'closed' | 'compact' | 'detail'` i `App.tsx`, ikke av `selection` alene.

### To høyder

| Høyde | Verdi | Når |
| --- | --- | --- |
| Kompakt | 270 px (som i dag) | Når man drar kanten ned |
| Detalj | omtrent 60 % av tegneflaten, minst 420 px | **Detaljer** åpner alltid her |

- **Kanten øverst på skuffen** (14 px) kan dras opp eller ned, eller klikkes for å bytte. Den viser «Detalj» eller
  «Kompakt». Sist brukte høyde kan huskes i `localStorage`, men **Detaljer** åpner alltid i detalj.
- **Veggrisset fyller skuffen.** Skalaen følger høyden (`wd-fit`, zoomregelen over), så detalj gir omtrent dobbelt så
  stor tegning. Innstillingene står til venstre.
- **To deler** (Bjørn 7.11.2026): innstillinger til venstre og veggrisset til høyre. Grafikkhylla, eller miniplanen når
  en dør er valgt, står under innstillingene og fyller resten av kolonnen. Grafikk er bare trykkfiler (ingen
  tekstilflis, ingen «Uten motiv»), små fliser fem i bredden, og last opp står fast i seksjonstittelen; et tomt
  bibliotek viser én bred «Last opp trykkfil». En valgt tekstil har duk og motiv i én seksjon («DUK · HOVEDMOTIV»). Før var de en egen kolonne i midten, og på
  iPad med begge sidepanelene åpne ble veggrisset bare rundt 160 px bredt. **Kompakt** viser ikke hylla eller
  miniplanen (de får ikke plass i 270 px ved siden av farger, side og knapper). De kommer fram når skuffen dras opp.
- **Planen blir et kart over skuffen,** med valgt vegg markert. Den krymper, og regelen for liten skala (`planScale.ts`,
  `detail: 'compact'`) gir et enklere kart av seg selv.

### Mens skuffen er åpen

- **Pillen er skjult.** Skuffen har alt pillen har.
- **Klikk på en annen vegg i kartet bytter skuffen til den veggen,** i samme høyde. Samme side vises hvis veggen har
  den. Det gjelder også dør, tekstil og dekal, som åpner i veggskuffen.
- **Klikk på et objekt med egen skuff** (frittstående tekstil, engangsteppe) bytter til den skuffen.
- **Klikk på et objekt uten skuff** (møbel, rom, takdrager) lukker skuffen og viser objektets pille.
- **Klikk på tomt gulv** lukker skuffen og fjerner valget.
- **Esc eller lukkeknappen** lukker skuffen og fjerner valget (Bjørn 5.11.2026: ingen vei tilbake til pillen, det ville
  gitt et ekstra klikk hver gang). Esc fra en dør går fortsatt først tilbake til veggen (`doorWall`), som i dag.

## Veggverktøyet farger vegg som finnes

I dag hopper `paintWalls` over moduler som finnes, så et klikk med veggverktøyet på en vegg gjør ingenting.

- Med veggverktøyet i hånden farger et **klikk på en plate som finnes** den platen i pennens RAL (`brush.ral`), med
  `colourPlates` (`domain/plateDecor.ts`). **Dra langs veggen** farger flere plater på samme vegg.
- Sikte og fantom følger [forhandsvisning.md](forhandsvisning.md): én stiplet linje over platen ved peking. Ved trykk
  vises veggsymbolet i den nye fargen med 40 % styrke og pillen «3 plater · RAL 5007». Lagres ved slipp, og Esc
  avbryter.
- Er fargen den samme som veggens egen farge, fjernes platens egen farge (`colourPlates` lagrer ingenting).
- Siste strøk vinner som med kosten i skuffen (Bjørn 18.11.2026): printen på siden du trykket, går av platene som
  farges (`paintPlates` → `paintPlatesAlong` i domain/paint.ts). Dekaler blir.
- Et klikk på en tom kant tegner ny vegg som før. Et drag som starter på tom kant, tegner også som før.
- Hintlinjen: «Klikk en vegg for å farge den · dra for flere plater · klikk en tom kant for ny vegg».
- Platebytte på standvegg prises som i dag (`calc/lines/swaps.ts`).

## Felles stil

Det som gjelder alle flater, knapper og skuffer (`src/ui/styles/app.css`, `src/ui/styles/tokens/`):

- **Ingen kantlinjer** på kort, svevere og knapper, bare skygge (Bjørn 7.11.2026). Skillelinjer er greit. I mørk modus
  skilles nivåene med lyshet: det som svever er lysere enn det under, og et valgt valg er lysere enn sporet sitt.
- **Én hover** for alt som kan klikkes og er tekst eller ikon på en flate: 7 % blekk over elementets egen fyll, og
  teksten blir blekk (Bjørn 3.11.2026).
- **Valgt** i et flatt valg er tydelig lysere enn hover (Bjørn 8.11.2026). Innstillinger bruker `--chosen`; bare
  tegneverktøy (Pensel-knappene og docken) får blekk (Bjørn 8.11.2026 og 10.11.2026).
- **Det som ikke gjelder** varen i hånden er grått der det alltid står, aldri skjult (Bjørn 14.11.2026).
- **Segmenterte valg** fordeler valgene jevnt over bredden: full bredde på egen linje, like brede som det bredeste når
  de deler linje med en etikett (Bjørn 2.11.2026).
- **Flate skuffer** (Bjørn 8.11.2026): innholdet rett på flaten, uten spor eller nedsenkede felt. En seksjon er en
  tittel i dempede versaler med verdien når innholdet ikke viser den («HELE VEGGEN · HVIT 9010»), ikonknappene til
  høyre, så innholdet (`Section` i `ui/controls.tsx`). Lengder står som tall med enhet, og feltet vises ved hover og
  fokus. Små fliser, så to rader får plass under duken på en iPad.

## Tester

- **Enhetstester** for `rotateFreeTextile`, rotering av møbel (`rot`, og ingen rotering når det ikke er plass) og
  `setObjectProduct`.
- **Pekerbeviset** (`scripts/pointer-replay.mjs`): `drawer` endrer seg for alle steg der et klikk før åpnet skuffen.
  Det er ventet og forklares i PR-en. Nye steg:
  - klikk, klikk igjen (beholder valget) og klikk utenfor på vegg, møbel og frittstående tekstil
  - Mer: skuffen åpnes i detalj
  - dobbeltklikk på en vegg: velger bare, og pillen vises
  - mens skuffen er åpen: klikk på en annen vegg (bytter), klikk på et møbel (lukker og viser pillen), klikk på tomt
    gulv (lukker)
  - veggverktøyet: klikk på en plate som finnes, og dra over tre plater
- **Kalkyle-snapshots:** uendret, bortsett fra fargelegging med veggverktøyet, som ingen eksempelskisse bruker.

## Rekkefølge

Én PR per punkt. Kjør `scripts/shots.mjs` og pekerbeviset mot `main`.

1. **Valg uten skuff:** klikkreglene, og egen tilstand for skuffen (`drawer`). Skuffen åpnes fra panelet
   inntil pillen finnes (dobbeltklikk var her først, og ble fjernet etter PR 5).
2. **Pillen:** komponent og plassering, innhold for vegg, tekstil, dekal, dør, rom, takdrager og engangsteppe, og
   **Mer**.
3. **Møbel og frittstående tekstil:** pille med variant (`setObjectProduct`) og rotering (`rot`,
   `rotateFreeTextile`), med tester.
4. **Skuffen i to høyder:** kompakt og detalj, kanten, planen som kart, og bytte av objekt mens skuffen er åpen.
5. **Veggverktøyet farger vegg som finnes.**

Når en PR er inne, oppdateres [kodekart.md](kodekart.md).

## Utenfor denne bestillingen

- Flytt-knapp og dupliser. Dupliser finnes ikke i appen.
- Pille for flere valgte objekter samtidig.
