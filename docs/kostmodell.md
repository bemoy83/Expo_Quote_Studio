# Kostmodell: hva ting koster oss

Bestemt 7.11.2026: **kostmotoren bygges i appen**, fra bunnen av. OMS har bare standardiserte stk-priser, som appen
henter. Alt som prosjekteres og bygges (vegger, takdragere, tekstil, disker og podier) får kost fra denne
motoren. Bjørns tekstilvegg-kalkulator er gått gjennom og stresstestet, men føres ikke videre; reglene plukkes inn
etter hvert når de er gode. Bakgrunn og stresstest: dokumentet «Tekstilvegg-kalkulatoren: hva den regner, og hva
appen kan hente».

Koden: `src/cost/` (`model.ts` reglene, `params.ts` tallene, `prices.ts` og `example-list.ts` leverandørens prisliste,
`basis.ts` kostgrunnlaget som fil, `items.ts` prisartiklene), tester i `src/cost/*.test.ts`. Motoren kobles til
kalkylen produkt for produkt: i dag systemvegg, takdrager og tekstilvegg (under).

## Kostgrunnlaget

Alt motoren regner med, prislister, parametere og ordrekost, er data i én fil: kostgrunnlaget (`src/cost/basis.ts`),
med egen versjon og dato (Bjørn 7.11.2026). Appen har et eksempelgrunnlag med oppdiktede priser. Det ekte lastes inn
på siden Kostgrunnlag og lagres bare i nettleseren, så innprisene aldri publiseres; appen styrer alle tall selv, og en
framtidig OMS er bare en kilde den kan lese prislister og salgspriser fra. Det filen ikke har, hentes fra eksempelet,
og siden sier hva.

Siden Kostgrunnlag viser hvert tall med sti, verdi, status (Bjørn, kalibrert, forslag, eksempel), kilde og dato, i faner
for innkjøp, avskrivning, arbeid og tider, ordrekost, påslag og DG, katalog og oppskrifter, med byggereglene og formlene
ved siden av (`src/cost/fields.ts`). Eksempeltall har en prikk og kan filtreres fram; tall regel 2 og 6 har, men kalkylen
ikke bruker ennå, er merket «ikke i bruk». Status, kilde og dato for egne tall står i filen under `merknader`, per sti.
En sti i «Slik er det regnet» er en lenke til radene den peker på. Nettleseren og «Last ned» holder bare
eierens egne tall; resten fylles fra appens gjeldende eksempeltall hver gang grunnlaget leses, så et nytt eksempeltall
i appen når fram i stedet for å fryses fra appversjonen som lastet filen. Appen leser bare filversjon 2.

Ved versjonsnavnet står en kode på fire tegn, for eksempel `a3f9`: et fingeravtrykk av alt kalkylen regner med, egne
tall og eksempeltall, prislistene som faktisk brukes og prisartiklene de gir (`code` fra `pricingFrom` i `src/pricing/data.ts`,
Bjørn 7.11.2026). Samme versjonsnavn med annen kode betyr andre tall, også når det er en appoppdatering som har endret
et eksempeltall. Lagrer man tilbudet, husker filen versjon og kode, og åpnes det med et annet grunnlag eller samme navn
med annen kode, sier appen fra. Nye tall for kalibrering er en ny fil med ny versjon, uten ny kode.

```json
{
  "format": "kostgrunnlag", "versjon": 2,
  "kostversjon": "2026-11 A", "dato": "2026-11-07", "kilde": "Bjørn",
  "parametere": { "indirect": 0.1, "owned": { "interest": 0.05 } },
  "ordrekost": [{ "id": "startkost-trykk", "name": "Startkost trykk", "cost": 400, "baseYear": 2022, "when": "trykk" }],
  "prislister": [{ "supplier": "Foga", "name": "Prislista A", "date": "2022-06", "currency": "SEK",
                   "items": [{ "artnr": "873 805 22", "name": "43TX", "group": "Fabric", "pack": 50, "unit": "m",
                               "price": 0, "broken": 0 }] }],
  "tider": { "stolpe-94-2490": { "plukk": 0.34, "vask": 0.34, "transport": 0.34 } },
  "oppskrifter": { "veggplate-976x2440": { "own": [["HDF-976x2440", 1, "plate"]], "dg": "utleie" } },
  "katalog": { "kost": { "mob.": 0.55 }, "tider": { "mob.": { "plukk": 1, "montering": 1 } } }
}
```

Engangsteppet rangerer leggeforslagene etter intern kost (materiale, teip og minutter, `parametere.carpet`), med
arbeidet til montørens timekost for kostgrunnlagets år, samme sats som alt annet montøren gjør (Bjørn 7.11.2026; den
egne satsen 650 kr/t er borte). Kunden betaler alltid lagte m².

`tider` er personminutter per enhet og håndteringssteg per prisartikkel, og `oppskrifter` hva artikkelen er laget av;
begge per prisartikkel-id (`src/cost/itemDefs.ts`), og det filen ikke har for en artikkel, hentes fra eksempelet.
`katalog` gjelder katalogprodukter uten oppskrift (møbler, gulv, folie, tjenester): kost som andel av salgsprisen og
minutter per steg, per gruppeprefiks, til OMS gir dem per produkt; et produkts egen kost eller tid går foran. Filversjon
1 (uten disse) leses fortsatt.

`parametere` har samme navn som `CostParams` i `params.ts`; «Last ned mal» gir hele eksempelet skrevet ut som
utgangspunkt. Antakelsene for tekstilrammen (InFrame), som endres under Regler på Kostgrunnlag, lagres på samme måte: bare det som er endret fra appens standard.

## Innkjøp

Prislisten lagres slik leverandøren trykker den: valuta, pakke, pris ved hel og brutt pakke, og dato. Foga Prislista A
juni 2022 (SEK) er innkjøpsprisene våre og **publiseres ikke** (Bjørn 7.11.2026): repoet og nettsiden er åpne. I appen
ligger en eksempelliste med oppdiktede priser for delene appen bygger med (`src/cost/example-list.ts`), med Fogas
ekte art.nr. Den ekte listen lastes inn som kostgrunnlag (under), senere fra OMS. Av appens Foga-deler finnes alle unntatt 92LL i Fogas liste. Kroken i 01
har ingen kost (Bjørn 10.11.2026).

`innkjøp i år = listepris × kurs × materialindeks fra listens dato × (1 + frakt)`

Kost regnes uten moms. Kommer en ny prisliste, legges den i et nytt kostgrunnlag, og indeksen starter fra listens dato.

## Direkte og indirekte kost

Kost i motoren er **direkte kost**: det en jobb bruker av utstyr, materiale og arbeid (Bjørn 7.11.2026). Indirekte kost
(administrasjon, lokaler, lager, biler, ledelse) er ett påslag i prosent av direkte kost, i `params.ts` (`indirect`,
eksempel 10 %). Den vises som egen linje i kalkylen og ligger aldri inne i reglene under, så den telles bare én gang.
DG regnes på direkte kost, og kalkylen viser hva som er igjen etter indirekte kost:

`DB = pris − direkte kost`, `DG = DB / pris`, `igjen etter indirekte kost = DB − direkte kost × påslag`

## Seks slags direkte kost

| # | Gjelder | Regel |
| --- | --- | --- |
| 1 | Eid og leid ut: profiler i standardlengde, koblinger, føtter, stolper, LED | årskost / bruk per år + innkjøp × tap per jobb, der årskost = (innkjøp − restverdi) / levetid + rente × (innkjøp + restverdi) / 2 + (vedlikehold + lager) × innkjøp |
| 2 | Spesialkapp: profil kappet utenfor sortimentet (byggeregel X9) | innkjøp per m × lengde × (1 + svinn) × (1 − gjenbruk) + kappetid |
| 3 | Kjøpt til jobben: trykt tekstil, folie, teip | innkjøp × (1 + svinn) |
| 4 | Arbeid: plukk, vask, transport, forhåndsmontering, montering, demontering | personminutter / 60 × timekost × (1 + andel overtid × overtidstillegg × lønnsandel) |
| 5 | Per ordre: startkost trykk, administrasjon, transport | fast, én gang per tilbud |
| 6 | Høyde: over 3080 mm, der 5-trinns stige ikke rekker (en vegg til 3040 eller 3080 teller som 3 m, Bjørn 27.11.2026) | monterings- og demonteringsminutter over grensen × faktor (de ekstra minuttene som egne arbeidsposter på linjen, `atHeight` i `calc/height.ts`, så kost, pris og arbeidsordre følger), og sakselift 4304 per time like lenge som det arbeidet, rundet opp til hele timer per ordre, som ordrekost. Liften står bare i kalkylen. En linje merker arbeid over grensen med `top` (hevet vegg, hevet takdrager, vaier og høy tekstil, rammen og duken) |

Regel 2 (spesialkapp) gjelder 43TX i en lengde som ikke er standard (byggeregel X9): materialet per meter i
prisartikkelen «43TX kappet til mål» (`cut` i oppskriften, DG-gruppe salg, fordi biten stort sett brukes opp) ,
kappetiden i «Kapp av 43TX» (`cuts`, minuttene fra `parametere.cut.minutes`) og ett «Kapptillegg per kappet ramme»
(bestille, kappe, gjære og merke, 30 min forhåndsmontering som plassholder). Uten tillegget kostet en kappet ramme nesten
det samme som en standard, fordi standardlengdene bare har 4 bruk; med det er 2040 rundt 380 kr billigere enn 2000
(Bjørn 27.11.2026). Standardlengdene er eid og leid ut per
meter (regel 1, gruppen `frame`). Regel 6 (høyde) brukes for hevet vegg og vaier
(`atHeight` i `calc/height.ts`, `liftCost` i `calc/summary.ts`).

`timekost = lastet sats × lønnsindeks fra basisåret / fakturerbar andel`

`lastet sats = timelønn × (1 + feriepenger) × (1 + arbeidsgiveravgift) + timelønn × (pensjon + andre personalkostnader)`

Til økonomi har satt timelønnen (0 = ikke satt), er den lastede satsen timekosten med sosiale kostnader slik den står
(391,40 kr i 2022), så kalkylen ikke endrer seg før noen setter tallet (Bjørn 17.12.2026). Arbeidsgiveravgiften regnes
også av feriepengene, som Skatteetaten sier.

Personminutter: to montører i 3 minutter er 6 personminutter. Bemanningen er synlig, uten skjulte faktorer.

Eid utstyr regnes slik utleiebransjen gjør det (Bjørn 17.12.2026): en kostnad per år, delt på hvor mange ganger
delen er ute det året. Hver artikkelgruppe (profiler, tekstilrammens profiler, plater, koblinger, føtter, tilbehør) har
levetid, bruk per år, restverdi, vedlikehold og forsikring per år og lager per år, de tre siste i prosent av innkjøpet.
Renten regnes på snittet av det som er bundet, innkjøp og restverdi delt på to, som selvkostforskriften gjør. Restverdi,
vedlikehold og lager er 0 til økonomi setter dem; da ligger vedlikehold og lager i indirekte kost som før, og kosten er
den samme. Levetid hentes fra regnskapets avskrivningstid, eller lageret delt på erstatningskjøp per år; bruk per år er
meter (stk) ute per år delt på meter (stk) på lager. Svinn er bare det som går tapt eller ødelegges på én jobb.

Overtidstillegget betales på lønnen, ikke på sosiale kostnader, så det ganges med lønnsandelen av timekosten.
Lønnsindeksen er egen, fordi lønn følger tariff og ikke materialpriser.

## Pris

`veiledende pris = direkte kost × (1 + indirekte) / (1 − DG-mål)`, med DG-mål per gruppe (se [prismodell.md](prismodell.md)). Kost og pris følger
samme indeks, så DG holder når selgeren gir rabatt (Bjørn 7.11.2026). Den indirekte kosten (10 %, administrasjon) ligger
inne i prisen på det motoren priser, ikke som eget gebyr på tilbudet: katalogen er regnet slik, kalkulatoren uten fast
del pluss 10 % (Bjørn 7.11.2026). Katalogvarer med OMS-pris får ikke påslaget, de har det allerede. Påslag gjøres om til DG med
`DG = påslag / (1 + påslag)`: 300 % er 75 %, 30 % er 23 %.

## Prisartikler fra motoren

Pris på tilbudet (Bjørn 7.11.2026): alt i katalogen selges til fast stk-pris fra OMS. For dem gir motoren bare kost,
DG og estimert tid i kalkylen. Motoren setter pris bare på det katalogen ikke dekker, tilpassede størrelser fra
tegningen (sum-produkter, se [prismodell.md](prismodell.md)).

Kalkylen bygger linjene av prisartikler (`src/cost/itemDefs.ts`). Hver prisartikkel får kost og pris fra motoren
(`src/cost/items.ts`): oppskriften i kostgrunnlaget sier hvilke Foga-deler (i listens enhet, meter eller stk) og egne
innkjøp artikkelen består av, og minuttene per håndteringssteg i kostgrunnlaget er personminuttene.

`direkte kost = sum av deler × kost per bruk + personminutter / 60 × timekost`, `pris = direkte kost × (1 + indirekte) / (1 − DG-mål)`

«Slik er det regnet»: motoren returnerer regnestykket sammen med kosten (`PriceItem.trace`: én rad per del og arbeid,
mengde × kost per enhet, tallene som ble brukt og hvor i kostgrunnlaget de står), og kalkylelinjen husker hvilke
prisartikler den er bygget av (`CalcLine.uses`). Trykker man på en linje i kalkylen, vises det (`ui/editor/calc/Trace.tsx`).
Det er samme kode som regner kosten, ikke en tekst om den; en test sjekker at radene summerer til kosten og formelen
gir prisen. Katalogprodukter uten oppskrift viser kost som andel av salgsprisen og gruppen den kommer fra.

Kosten regnes for året i kostgrunnlagets dato, så samme kostgrunnlag gir samme priser; nytt år er ny versjon. Mangler
kostgrunnlaget pris på en del, eller artikkelen oppskrift, får den ingen kost: den er ute av prislisten, linjer som
bruker den står med «kost mangler», og kalkylen sier øverst hvilke artikler det gjelder. Ingen tall står i stedet.

Med oppskrift i dag (trinn 3): stolpe 94 med fot i hver lengde (standard, lav vegg og gjerde), topp- og bunnskinne i
hver modullengde (også gjerdets opptil 1960), hver plate i sortimentet (V5: sin andel av en 976 × 2440 etter areal,
utenfor sortimentet per m² med tillegg), dør, forheng,
takdrager i alle lengder, fotplate 750 med 795 og skjøt over tekstilvegg (utleie), og montering per modul,
støtteplate, platebytte, takdrager per meter og takdragerstolpe (arbeid). Plater, dører og forheng er egne
innkjøp utenfor Foga, i en egen eksempelliste (`src/cost/own-list.ts`).
Et grunnlag med egen liste over egne innkjøp, lagret før appen fikk en artikkel (hylleplatene i 2026-11 A), får
eksempelradene for det listen mangler. De vises som eksempeltall på Kostgrunnlag til de får en egen pris, og lagres
ikke i filen før da (`withExampleRows` i `src/cost/basis.ts`, Bjørn 10.11.2026). Foga-listen er en ekte prisliste og
fylles ikke.

Tekstilvegg (trinn 5) prises helt av motoren, også der katalogen har fastpris: som salgsverktøy skal standen kunne
tilpasses kundens ønske uten regler for å kombinere katalogprodukter (Bjørn 7.11.2026). Katalogens fastpriser blir
målet motoren kalibreres mot, innenfor en toleranse. Rammedelene er utleie: 43TX og 92LTX per meter, 617, 609, 604,
520 med 503, stag 90 per meter og per stk med 2 × 600, fotplate 740 og 730. Arbeidet er håndtering per ramme, montering
per kobling (617 og begge ender av hvert stag) og montering av duk per meter omkrets. Duken kjøpes til jobben, med svinn
(type 3): trykk på Blackback som standard, hvit duk, og kundens egen duk bare montert. Tidene for tekstil er ikke
kalibrert ennå.

Rammeprofilene (43TX, 92LTX og stag 90) har egen slitasje, gruppen `frame`: 4 bruk, som i Bjørns kalkulator. 43TX i
en lengde utenfor standardlengdene (X9) kostes som spesialkapp (regel 2), ikke som utleie. Eksempeltall som må sjekkes mot
lageret (Bjørn 7.11.2026).

## Ordrekost

Startkost trykk (400 kr, 2022), administrasjon og vareplukk (20 personminutter) og gange til og fra standen kommer
én gang per tilbud, ikke per ramme eller linje: tre motiver får én oppstart, én vareplukk og én gange (Bjørn
7.11.2026). Gange er én montør, 10 min til og 10 min fra, ved montering og ved demontering (40 personminutter, Bjørn
10.11.2026); gangen ved montering står på arbeidsordren som egen linje i tidstabellen (`workOrder: true`), demontering
bare i kosten. Det er gange, ikke kjøring. Startkost trykk bare når tilbudet har trykt tekstil. De ligger i kalkylens kost
(`margin.order`) og senker DG, men ingen linje på tilbudet bærer dem; katalogen dekker dem i dag med 10 % påslag for
administrasjon. Verdiene ligger i kostgrunnlaget (`ordrekost`, med `when: "trykk"`).

## Tallene

Alle i `src/cost/params.ts`. Tallene eies ikke av Bjørn, men av den som har dem (Bjørn 17.12.2026): **økonomi** det som
står i regnskapet (innpriser, lønn, rente, levetid, restverdi, vedlikehold, lager, indirekte kost, indekser, kurs,
frakt), **drift** det som måles på lager og jobber (bruk per år, tider, tap, ordrekost, kapp, høyde, teppe) og
**ledelsen** DG-målene. Eieren står ved hvert tall på siden Kostgrunnlag (`ownerOf` i `src/cost/fields.ts`).

Hvert tall har en status: **plassholder** (et tall å regne med til eieren har satt det), **anbefalt** (fra en offentlig
kilde med lenke), **fastsatt** (satt av eieren, med navn og dato) eller **kalibrert** (tilpasset ekte jobber). Status fra
filer lagret før 17.12.2026 leses om: Bjørn blir fastsatt, forslag og eksempel blir plassholder. Der en offentlig kilde
gir et tall eller en metode, står anbefalingen ved siden av plassholderen med lenke (`RECOMMENDATIONS`), men den brukes
ikke før eieren tar den, så kalkylen ikke flytter seg uten at noen har bestemt det. Siden og kalkylens «Internt» viser
hvor mange plassholdere kosten bygger på, per eier. Bakgrunn: «Kalkylen etter bransjekonvensjon: forslag» (17.12.2026).

Tabellen under er dagens plassholdere og anbefalte tall:

| Tall | Verdi | Kilde |
| --- | --- | --- |
| Levetid, eid utstyr | 2 år | plassholder (Bjørns anslag fra innkjøp og lager) |
| Bruk per år: profiler og plater / koblinger, føtter og tilbehør | 7 / 12,5, altså 14 og 25 bruk i levetiden | plassholder, kalibrert 7.11.2026 |
| Restverdi / vedlikehold og forsikring / lager, per gruppe | 0 / 0 / 0 % (vedlikehold og lager ligger da i indirekte kost) | plassholder |
| Bruk per år: tekstilrammens profiler (43TX, 92LTX, 90) | 2, altså 4 bruk i levetiden | plassholder, Bjørns kalkulator |
| Rente på snittet av bundet kapital | 5 % per år | plassholder; anbefalt bedriftens lånerente, ellers 3 mnd NIBOR + 0,7 pp (selvkostforskriften 2026) |
| Tap per jobb | 1 % av innkjøp | plassholder |
| Indirekte kost | 10 % av direkte kost | plassholder; anbefalt faste kostnader / direkte kost fra regnskapet |
| DG-mål: utleie / arbeid / salg | 75 % / 56 % / 23 %, påslagene 300 % / 125 % / 30 % i Bjørns kalkulator | plassholder, eies av ledelsen |
| Timekost med sosiale kostnader | 391,40 kr, 2022, brukes til timelønnen er satt | plassholder (Bjørn 7.11.2026) |
| Timelønn uten tillegg | 0 = ikke satt | plassholder |
| Feriepenger / arbeidsgiveravgift / pensjon | 12 % / 14,1 % / 2 % | anbefalt: ferieloven (5 uker), Skatteetaten 2026 sone 1, OTP-minimum |
| Andre personalkostnader | 0 % | plassholder |
| Fakturerbar andel | 100 % | plassholder; anbefalt 80 % (montører 70–85 %) |
| Overtidstillegg | 100 % | plassholder (Bjørn 7.11.2026; tariffavtalen) |
| Lønnsandel av timekosten | 80 % | plassholder |
| Materialindeks | +10 % 2023, +6,7 % 2024, +6 % 2025 og 2026, så +5 % | plassholder (Bjørns kalkulator); anbefalt SSB PPI metallindustri |
| Lønnsindeks | samme tall som materialindeksen | plassholder |
| Kurs SEK | 1,00 | plassholder, ikke ekte kurs |
| Frakt | 0 | Bjørn: kanskje 1 700 kr per bestilling, må sjekkes |
| Spesialkapp: gjenbruk / svinn / kappetid | 25 % / 10 % / 5 personminutter | forslag |
| Kjøpt til jobben: svinn | 5 % | forslag |
| Høyde: grense / faktor / sakselift per time | 3 080 mm / 1,25 / 967 kr | Bjørn / forslag / Bjørn 27.11.2026 (4304 timeleie uten fører) |
| Startkost trykk | 400 kr, 2022, per tilbud med trykt tekstil | Bjørns kalkulator |
| Administrasjon, transport | 20 personminutter hver, per tilbud | Bjørns kalkulator |

Eksempel med eksempelprisen 150 kr per m profil, byttet hvert andre år og ute 7 ganger i året, uten restverdi,
vedlikehold og lager: 1 m koster (150 / 2 + 75 × 0,05) / 7 + 150 × 0,01 = 12,75 kr per bruk. Med 10 % restverdi og 5 %
vedlikehold og lager per år blir årskosten 135 / 2 + 165 / 2 × 0,05 + 7,5 = 79,13 kr, og bruken 79,13 / 7 + 1,5 = 12,80 kr.

## Kalibrering

7.11.2026 mot tre stander Bjørn har priset, der utstilleren betaler vegger og takdragere. Prisen er det som selges i
dag, og timene er persontimer for hele varereisen, montering og demontering inkludert:

| Stand | Vegg / takdrager | Pris | Timer |
| --- | --- | --- | --- |
| Hjørne 4 × 3 | 7 / 7 m | 6 202 | 1,84 |
| Rekke 5 × 3 | 11 / 5 m | 9 020 | 2,69 |
| Hjørne 7 × 4 | 11 / 15 m | 10 230 | 3,03 |

Prisene er nøyaktig 765 kr per meter vegg og 121 kr per meter takdrager, uten fast del per stand. Tiden er omtrent 14
minutter per meter vegg og 2 per meter takdrager.

Før kalibreringen ga appen, med ekte Foga-priser, 3,3 ganger prisen og 3,4 ganger tiden. Etter: tidene for vegg- og
takdragerartiklene er skalert med 0,34 og 0,15 (fordelingen på stegene beholdt, og de skalerte tallene er det som står i
eksempeltidene i `src/cost/itemDefs.ts`, så tallet som vises er tallet som brukes), og
bruk i levetiden er 14 for profiler og plater og 25 for koblinger (var 4 og 10 i Bjørns kalkulator). Da treffer appen
alle tre innen 3 % på tid, og kosten gir DG 70 % på dagens pris (prisen er nå OMS-prisen, 765 kr per meter vegg og
121 per meter takdrager). Tidene sjekkes i `src/calc/calc.test.ts`; prisene sjekkes utenfor repoet,
fordi den ekte prislisten ikke publiseres.

Fanen Referanser på siden Kostgrunnlag regner de tre standene og frittstående tekstilvegger på 3 til 6 m, på
standardlengdene 2970, 3970, 4970 og skjøtt 5970, pluss en kappet 3000 (3000 er ingen standard, Bjørn 27.11.2026), med
kostgrunnlaget i bruk (`src/calc/referenceSet.ts`): pris, kost, DG og timer. Med endringer som ikke er lagret, viser den
tallene med endringene og forskjellen fra nå, så et nytt tall kan sjekkes mot kalibreringen før det lagres som ny
versjon.

## Redigering og versjoner

Et tall endres ved å trykke på det på siden Kostgrunnlag: ny verdi, status og kilde. Endringene samles og lagres
sammen som en ny versjon med foreslått navn (`2026-11 A` blir `2026-11 B`, ny måned begynner på A) og en kommentar.
Endringen går samme vei som en innlastet fil (`withValues` i `src/cost/fields.ts`: skrives inn i filen og leses på
nytt), så det som lagres er det samme som «Last ned» gir. En prisliste kan limes inn fra et regneark, én vare per linje
med varenr først og pris sist; ukjente varenr hoppes over. Historikken (`src/cost/history.ts`) har gammel og ny verdi
for hvert tall, ligger bare i nettleseren som kostgrunnlaget, kan lastes ned, og «Tilbake til forrige versjon» bruker
grunnlaget den nyeste versjonen erstattet. Et tall kan også få «Satt av» (navn), og en anbefaling kan tas med «Bruk
anbefalt», som setter verdien, status anbefalt og lenken som kilde.

**Skjema for økonomi** (Bjørn 17.12.2026): alle tallene som regneark (CSV med semikolon og desimalkomma, så Excel åpner
det som kolonner): sti, eier, gruppe, tall, enhet, verdi (prosent som 12 for 12 %), status, kilde, satt av, dato,
anbefaling og lenke (`src/cost/sheet.ts`). Utfylt og lest inn blir radene endringer på siden, som lagres som en ny
versjon på samme måte som en endring der. En endret verdi uten status blir fastsatt; ukjente stier og verdier som ikke
er tall nevnes og hoppes over.

**Ingenting går tapt ved innlesing** (17.12.2026). Kan ikke appen lese kostgrunnlaget eller historikken som ligger i
nettleseren (for eksempel en eldre filversjon), tas teksten vare på under en egen nøkkel før noe skrives over den, og
siden sier fra med «Last ned» og «Forkast» (`loadCostBasis` og `loadHistory` i `src/persistence/storage.ts`). Før falt
appen stille tilbake til eksempeltallene, og neste lagring gjorde tapet permanent.

## Åpent

Det som mangler i kostgrunnlaget (kurs, frakt, levetid, bruk per år, fortolling, henting fra OMS), står i
[ikke-bygget.md](ikke-bygget.md).
