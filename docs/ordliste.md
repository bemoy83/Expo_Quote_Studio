# Ordliste

Ordene i domenet, slik selgeren og montøren bruker dem, med navnet i koden ved siden av.

## Navneregel

- **Det brukeren ser, er norsk:** tekster, feilmeldinger (`ui/feilTekster.ts`), linjer på tilbud og plukkliste,
  nøklene i skissefilen og kostgrunnlaget (se [beslutninger/filformat-norske-nokler.md](beslutninger/filformat-norske-nokler.md)).
- **Koden er engelsk:** typer, funksjoner, variabler og kommentarer. Et domeneord uten godt engelsk ord beholdes på norsk
  (`felt`, `Grunnlag`, feilkodene i `Feil.kode`), og står da i listen under.
- **Foga-navn står som de er:** 43TX, 92LTX, 194, 292, 600 og de andre profilene og koblingene heter det samme i koden
  som i Foga-katalogen.
- Et nytt domeneord legges inn her i samme PR som det kommer i koden.

## Standen

| Ord | I koden | Hva |
|---|---|---|
| Skisse | `Sketch`, skissefil `SketchFile` | Prosjektet med variantene, som lagres og åpnes |
| Prosjekt | `Project` | Kunde, messe, hvem som betaler standveggene, grunnlagets kode |
| Variant | `Variant` | Én utgave av standen (A–D), med egen kalkyle |
| Stand | `Stand` | Flaten: bredde, dybde, åpne sider |
| Standvegg | `Wall` på standgrensen, `StandWallTerms` | Vegg mot nabo eller bakvegg; arrangørens eller utstillerens |
| Innervegg | `Wall` inne på standen | Vegg som deler standen |
| Vegg | `Wall` | Rett linje av moduler mellom to punkter |
| Modul | `BuiltModule` (`domain/walls.ts`) | Ett felt mellom to stolper, normalt 1000 c/c |
| Felt | `felt`, `upperFelt` (`domain/faces.ts`) | Platen i en modul; hevet vegg har et øvre felt |
| Stolpe | `post`, `POST_LEN` | Profil 94 med justeringsfot |
| Skinne | `SectionRail` | Topp- og bunnskinne mellom stolpene |
| Hevet vegg | `raise` | Vegg over 2,5 m med stolpeskjøt og øvre felt (V18–V22) |
| Lav vegg, gjerde | `low`, `fence` | Kortere stolper (V23, V26) |
| Dør, forheng | `Opening` | En modul med overstykke og dørblad eller forheng |
| Takdrager | `InnerBeam`, `beams` | Profil 292 over standen |
| Fotplate | `foot`, `footPlates` | Platen som holder en vegg eller ramme oppe (S5) |
| Støttevaier | `wire`, `wires` | V-oppheng til taket (S9, S10) |
| Rom, bakrom | `Room` | Et lukket område med dør, gjenkjent fra veggene |
| Gulv | `Floor`, `FloorTile` | Teppe og fliser |
| Møbel | `Furniture` (`PlacedObject`) | Plassert vare fra katalogen |
| Disk, podium | `Podium` (`PlacedObject`), `CounterSection` | Bygget på stedet av Foga-deler |
| Hylle | `Shelf` | 6311 på en vegg (H1–H13) |
| Dekal, print | `Foil`, `PlateDecor` | Folie eller trykk på en plate |
| Motiv | `Motif` | Bildet på en dekal eller duk |

## Tekstil

| Ord | I koden | Hva |
|---|---|---|
| Tekstilvegg, ramme | `Textile`, `TextileWall` | 43TX-ramme med duk, på vegg (InFrame) eller fri på fotplater |
| Fri ramme | `FreeTextile` | Ramme som står på egne fotplater |
| Duk | `TextileFace`, `TextileFill` | Stoffet på én side av rammen |
| Kobling | `coupling`, `couplings` | Der to profiler møtes og holder hverandre |
| Hjørne | `corner`, `cornerPosts` | To rammer i vinkel; 92LTX der hjørnet synes utenfra |
| T | `tees` | En ramme som møter en annen på midten; 194 |
| Tekstildør | `TextileDoor` | Dør mellom to tekstilrammer (X21) |
| Støttestag | `braces` | Profil 90 på rammens bakside |

## Kalkyle og pris

| Ord | I koden | Hva |
|---|---|---|
| Kalkyle | `CalcResult`, `calc()` | Det kalkylen bygde og linjene med kost og pris |
| Grunnlag | `Grunnlag` (`calc/grunnlag.ts`) | Regler, katalog, kostgrunnlag og prisartikler kalkylen regner med |
| Kostgrunnlag | `CostBasis` | Tallene økonomi eier: timepris, bruk, indirekte kost |
| Prisartikkel | `PriceItem`, `ItemDef` | Det som får kost og pris i kalkylen |
| Kalkylelinje | `CalcLine` | Én linje i kalkylepanelet |
| Gruppe | `CalcGroup` | Vegger, tekstil, gulv, møbler … |
| DG | `Margin`, `dgTarget` | Dekningsgrad |
| Ordrekost | `OrderCost` | Kost én gang per tilbud |
| Posisjonsnummer | `positions` | Samme nummer på tilbud og tegning |
| Stykkliste, deleliste | `Bom`, `bom()` | Foga-delene standen bygges av |
| Plukkliste, arbeidsordre | `WorkOrderPage` | Det montøren plukker, uten art.nr og kost |
| Tilbud | `QuotePage` | Det kunden får |
| Feil | `Feil` (`domain/result.ts`) | En feil med kode; teksten står i `ui/feilTekster.ts` |
