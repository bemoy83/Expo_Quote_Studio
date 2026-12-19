# Ikke bygget ennå

Det ene stedet for alt som er bestemt, ønsket eller nevnt, men ikke er i appen. Byggereglene
([byggeregler.md](byggeregler.md)) og de andre dokumentene beskriver bare det som er bygget.

- **Regelnummeret** viser hvor punktet hører hjemme når det bygges. Et punkt uten nummer får nummer når regelen skrives.
- **Når et punkt bygges**, skrives det inn i regelen (eller dokumentet) og strykes her, i samme PR.
- **Nytt ønske eller ny beslutning som ikke bygges nå**, føres her, ikke som «senere» i en regel.

Sist gått gjennom mot `main` 8.12.2026.

## Vegg og hevet vegg

- **V6** Endre en standvegg med godkjenning fra nabostanden. Sjelden og ikke verdt å modellere nå, så appen låser
  standveggene helt (vegger.md).
- **V10** Print og felt (hyller, dekal) per del av en delt plate. I dag tar en delt plate ikke print.
- **V12** Veggmål på arbeidsordren (`wallMeasures`): koden ligger klar, men er slått av (Bjørn 14.11.2026).
- **V14** Andre mål enn hele og halve meter, og diagonaler, på standarealet.
- **V15** Print, dekaler og diskfarger inn i dekorregisteret (trinn B1b og B2). Høydeadressen finnes for fargen på øvre
  felt (`/upper`, V20); print og dekaler ligger fortsatt per modul, med `Foil.upper` for øvre felt.
- **V18** Høy vegg bygget fra bunnen (92 i bunn, uten fot, topp 3040). Trinn i én vegg er bygget («Feltets høyde», V21,
  V23).
- Veggskuffen: velge flere felt samtidig, og velge felt (også øvre felt, V20) ved klikk i plan eller 3D (parkert).
- **Lav vegg, resten** (V23, Bjørn 7.12.2026): hjørnehylle på lav vegg (01-skinnen henger fra toppen av en standard
  vegg); takdrager i gjerdehøyde (kan komme senere).
- **Gjerde, resten** (V26, Bjørn 8.12.2026): høydevalg i pennen og skuffen (motoren bygger 590 og 1090, bare 1090
  tegnes nå); regel for å dekke åpne sider av en stand.
- **Felles flytt, strekk og snu for alt som tegnes som en strek** (Bjørn 7.12.2026, «messe-LEGO»): vegg, tekstilvegg,
  takdrager, dør og gjerde. Grepene virker på formen (strek, omriss, punkt), produktet sier bare hvor det kan stå og
  hvilke steg det bruker. Endegrep (`LINE_ENDS`), flyttegrep for streker (`LINE_MOVES`) og ett dørgrep (`DOOR_MOVES`)
  er felles (7.12.2026); gjerdet er en vegg med produkt og bruker dem som de er (V26, 8.12.2026).
- **Foga-biblioteket, resten** (plan «Foga-bibliotek og robust motor», Bjørn 8.12.2026): rå lagerlengder som kappes
  til mål ved siden av ferdige standardlengder med koblinger (trenger Bjørns liste); profiler som ikke er målt ennå har
  bare et tverrsnitt i `foga/parts.ts` (92B, 92R, 92LL, 66, 82, 84, 85, 88, 101, 92TX, 03TX, 80TX) og får omriss når
  de tas i bruk.
- Snekret vegg som produkt, også som fysisk hinder for takdrager (T13) og på motoren (prismodell.md § 8).

## Tekstil

- **X9** Egne standardlengder for 92LTX-hjørnet (butt ende mot 92LTX): i dag er en ramme med hjørneende kapp. I
  studien av standardlengder (Bjørn 16.12.2026, 220 simulerte stander) var 24 % av skinnene slike; de faste lengdene
  for c/c − 40, c/c + 40 og c/c − 80 er bygget.
- **X14** Høy ramme på vegg festet med egne profiler inne i rammen, plassert så de kobler til stolpene med 520
  (Bjørn 16.12.2026). I dag holdes en ramme over veggtoppen av hevet vegg eller vaier.
- **X18** Tekstilramme hengt fra taket som et skilt (Bjørn 28.11.2026). En ramme som ikke står på gulvet, hører hjemme
  her (X14).
- **X19** Kobling mellom ramme og stolpe der en stående 43TX ligger utenpå 94 (brutto) og sperrer 520, og der rammen
  ikke går langt nok forbi stolpen til at kanalen er fri, som ved stolpens flate (standardlengdene c/c − 40, Bjørn
  16.12.2026). Hvor langt 520 krever, venter på Bjørns skisse (`wall.fixing.shift` = 25 forbi c/c er Bjørns anslag). Der en
  stående 43TX står c/c likt med 94, 194 eller en annen 43TX, ligger kanalene på linje, og en kobling kanal mot kanal
  (ikke 520) er mulig. I dag står
  plassholderen `kobling-tbd` uten pris (Bjørn 29.11.2026: til han har en ny løsning).
- **Tekstildør** (X21, Bjørn 6.12.2026), det som gjenstår: å male eller
  printe døren med Fabric- og Profilering-pennene i planen (Bjørn 16.12.2026: venter; pillen og skuffen gjør det).
  Karmvegg lavere enn døren (Bjørn 16.12.2026, ikke nå): kravet om 2540 gjelder dør med overstykke, og en karmvegg
  lavere enn overstykket kan likevel koble der rammene overlapper. Et dørblad uten overstykke krever ikke høyere karm enn
  bladet selv. I dag må karmveggen være minst 2540.
- **Tekstildørens blad usynlig mens pekeren er nede** (Bjørn 6.12.2026, iPad): når slagsiden velges ved å trykke og dra,
  vises dørbladet noen ganger ikke før slipp. Bare Fabric-døra, aldri Flex-døra, og bare på iPad (lar seg ikke
  gjenskape i Chromium). Parkert denne runden.
- **Stolpe 194** (X23, Bjørn 6.12.2026), det som gjenstår: to rammer på samme vegg som ble delt av en T,
  blir ikke én igjen når T-en tas bort. Prisen på 194 er et eksempel.
- **Tekstil koblet til Flex** (Bjørn 12.12.2026: «nei, ikke foreløpig»): en tekstilvegg som ender mot en Flex-stolpe
  eller -flate (ende, hjørne, T, i linje) står bare inntil på egne fotplater (M1). Ramme mot 94-flaten festet med 520
  er foreslått, ikke bestemt. (Tekstildøren kobler alt i dag mot en Flex-stolpe, X21.)
- **194 i linje ved ulik høyde** (Bjørn 12.12.2026: «ikke foreløpig»): to tekstilvegger ende mot ende i linje som ikke
  blir én (ulik høyde eller duk), står inntil hverandre uten stolpe, med hver sine fotplater.
- **«Løs opp» ved dørkarm** (Bjørn 9.12.2026): motoren kan løse opp et hjørne der en tekstildør har karm (døren står
  da alene på egne 194 på fotplate, X24), men bryteren er skjult i hjørnepillen der en dør står.
- **Fabric i venstre skinne** (Bjørn 6.12.2026): Fabric er eget verktøy i docken, men tekstilveggene står fortsatt
  under Profilering i venstre skinne «for nå». En egen fane for Fabric er ikke bygget.
- Tekstildør senere: utenpåliggende lås, og forheng i tekstilvegg (på vent). En dør som står alene flytter ikke med en
  vegg den bare står inntil.
- **Én lagret linjeliste** (Bjørn 12.12.2026, «Tekstilmotoren etter LEGO-prinsippet»): Flex og fabric oppfører seg
  likt og leses som spenn på linjer (`domain/lines.ts`), men lagres fortsatt hver for seg (`Wall`, `Textile`, `Door`,
  `TextileDoor`). Én lagret liste med vegger og dører tas når oppførselen er lik.
- LED: tekstilvegg med kantlys og Samba-duk foran. Appen tegner ikke LED ennå.

## Disk og podie

- **K17** Lås på skyvedør.
- **K24** «Perfect-corner»-disk: tekstilrammer som møtes i hjørnet av disken, som en egen disk (Bjørn 5.12.2026). I dag
  ligger rammene utenpå hverandre.
- **K24** Ramme over bare en del av en diskside. I dag dekker rammene hele den lukkede strekningen (Bjørn 6.12.2026:
  parkert).

## Hylle og heng

- **H6** Heng: egen pensel ved siden av Hylle i «Hyller og heng», festet som hyllene i 94-stolpenes kanal. Heng skal
  stå bare mellom stolper med ledig kanal (Bjørn 8.11.2026).
- **H9** Felt med hjørne i begge ender (1 m mellom to vegger).
- **H11** Ensom hjørneplate foran på 91F i tvillingskinnen når et møtende par låser den (Bjørn vurderer).

## Takdrager og støtte

- **T19, V18** Hevede takdragere på hevet vegg (Bjørn 27.11.2026: senere).
- **F2** Enveis fotplater, om det trengs.
- **Varsel over 4 m.** Hos tyske messer er alt over 4 m en spesialkonstruksjon som må godkjennes og beregnes av statiker
  (Messe Frankfurt, Messe Stuttgart). Appen tillater tekstil opp til 5040 og hevet vegg uten å si fra (Bjørn 17.12.2026:
  ikke blokkerende, følges opp senere).
- **S3, S5 mot sidelast.** Støttereglene sammenligner støtter med hverandre (et hjørne holder like godt som en
  fotplate), ikke mot en last. Tyske messer krever at alt som kan velte tåler 0,125 kN/m² sidelast opp til 4 m og
  0,063 over (Messe Stuttgart 5.1, Messe Friedrichshafen 4.1). Med antatt 10 kg/m² holder fotplaten (arm 250 mm) bare
  om lag en sjettedel av det. Trenger ekte vekt per m² for en Flex-modul og vekten av fotplate 750 fra Foga før reglene
  kan regnes mot lasten. 3 m-avstanden (S3) og 1,5 m per støtte (S5) beholdes til da; de stemmer med messenes krav om
  støttevegger fra om lag 3 m (Bjørn 17.12.2026).

## Plassholdere som venter på ekte tall

Bygget med en plassholder; regelen står, men tallet eller art.nr. er ikke kjent.

- Art.nr: skrue M5 × 10 i bruen mellom tekstilramme og disk (K24), øyebolt M5 (S9), gjennomgående øyebolt for 43TX (X14), korte moduler 6121–6123 (V1), forhøyning 6124 (V22).
- Tider til de er målt: K9 (disk bygget på stedet), K17 (skyvedør), K19.
- Tillegget for en veggplate utenfor sortimentet (V5): 15 min per plate er en plassholder til Bjørn har et tall.
- Håndteringstiden per plate (V5): en hel plates tid (plukk, vask, transport) delt etter areal er en plassholder.
- Gjerde 6127 (V26) og lav vegg 6126 (V23): art.nr og eksempelpris er plassholdere.

## Kost og pris

- Kuber (frittstående eller hengende fra taket). Ikke et veggprodukt.
- Kalkylepanelet: korte navn laget av seg selv, husket sortering, «Vis som kunde» og markering per modul for vegg,
  takdrager og gulv (i dag går de på gruppen). Brukere finnes ikke ennå, så panelet viser alltid selgerens visning
  (`AUDIENCE` i `ui/calc/view.ts`).
- Kost og tid for produkter som ikke tegnes (strøm, lys, AV, planter, skap og løse linjer): de har pris på tilbudet,
  men ingen kost, ingen montørtid og ingen DG. Gjennomgang av produktene senere (Bjørn 17.12.2026).
- `Pos.` som kolonne i kalkylepanelet. Panelet markerer i planen gjennom posisjonsnumrene, men viser dem ikke.
- Kostgrunnlaget: plassholderne satt av eierne (økonomi: kurs SEK–NOK, frakt, levetid, restverdi, vedlikehold, lager,
  rente, timelønn, fakturerbar andel, indirekte kost, indekser; drift: bruk per år, tap; ledelsen: DG-mål); om
  fortolling fra Sverige gir kost utover frakt (regnskap).
- Eier per tall er en merknad, ikke en tilgangskontroll: uten brukere kan alle med siden endre alle tall.

## Fra OMS senere

Appen eier alle kostnader, priser og tider i dag. OMS blir en kilde appen leser fra.

- Standtype og kjøpt areal (så valget av standtype faller bort), og arrangørens farge fra prosjektet.
- Lagerstatus mens det tegnes, fulgt per prosjekt.
- Kunderabatter og prislister per kunde eller messe.
- Ramme (leie) og trykk (salg) solgt hver for seg, så faste kunder kan leie rammen på nytt.
- Kostgrunnlaget hentet fra OMS i stedet for fra fil, og bruk per år per artikkel når historikken finnes.
- Samlet plukkliste for et helt arrangement (P4).
- Tegningen som oppskrift: artikler og koordinater lagret med tilbudet gjennom hele systemet.
- Samme stand regnet med to grunnlag ved siden av hverandre (for eksempel gammelt og nytt kostgrunnlag, eller to kunders
  prislister). Grunnlaget er en parameter til kalkylen (`calc/grunnlag.ts`), så det er en liten jobb; tas når OMS eller
  økonomi trenger det (delplan D, Bjørn 17.12.2026).

## Verktøy og visning

- Shift med trykk midt i draget omarbeides likt for alle penner.
- Tøm i 3D.
- Pillens hode er skjult under 820 px bredde.

## Lagring

- Skisser fra versjon 1–8 åpnes ikke, men råteksten tas vare på og kan lastes ned fra banneret (Bjørn 17.12.2026: ikke nødvendig nå). Et steg 8 → 9 kan legges til i `persistence/migrations/` hvis en slik fil trengs.

## Kode og struktur

Det som gjensto etter planen for kodekvalitet (PR #453–#475, 17.12.2026), og som ikke endrer hva appen gjør. Prinsippet er
i [arkitektur.md](arkitektur.md): kalkylen bygger standen én gang, og plan, 3D og dokumentene leser det.

- 3D tegner 92LTX-hjørnestolpene fra egne `cornerEnds` og `builtEnds` (`scene3d/build/textile.ts`), mens planen leser
  `Production.cornerAt` fra kalkylen. Samme slags avvik ga to hjørner i 3D 16.12.2026.
- Veggrisset regner feltene selv med `felt` (`domain/faces.ts`) i stedet for å lese snittene kalkylen bygger
  (`Built.sections`).
- Prisartiklene (`cost/itemDefs.ts`) lages av standardreglene (`RULES`): veggspenn, hevelengder og hylleskinner. Et grunnlag
  med egne regler får ikke artikler for andre lengder. Trengs først når en kunde eller dato kan få egne regler (OMS).
- Plan-pekertesten (`scripts/pointer-replay.mjs`) venter på en «Vegg»-knapp i docken som ikke finnes lenger, og kan ikke
  kjøres. 3D-pekertesten og skjermbildene virker.
- Daterte kommentarer («Bjørn 28.11.2026: …») er ikke flyttet til byggereglene eller beslutningene. Testen
  `src/test/datedComments.test.ts` holder tallet nede; flytt dem i filene du likevel endrer.
- Mappene `ui/editor/` og `ui/pages/` (planen fase F) er ikke laget. Ikke verdt støyen i historikken nå.
