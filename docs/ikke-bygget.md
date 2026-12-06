# Ikke bygget ennå

Det ene stedet for alt som er bestemt, ønsket eller nevnt, men ikke er i appen. Byggereglene
([byggeregler.md](byggeregler.md)) og de andre dokumentene beskriver bare det som er bygget.

- **Regelnummeret** viser hvor punktet hører hjemme når det bygges. Et punkt uten nummer får nummer når regelen skrives.
- **Når et punkt bygges**, skrives det inn i regelen (eller dokumentet) og strykes her, i samme PR.
- **Nytt ønske eller ny beslutning som ikke bygges nå**, føres her, ikke som «senere» i en regel.

Sist gått gjennom mot `main` 6.12.2026.

## Vegg og hevet vegg

- **V6** Endre en standvegg med godkjenning fra nabostanden. Sjelden og ikke verdt å modellere nå, så appen låser
  standveggene helt (vegger.md).
- **V10** Print og felt (hyller, dekal) per del av en delt plate. I dag tar en delt plate ikke print.
- **V12** Veggmål på arbeidsordren (`wallMeasures`): koden ligger klar, men er slått av (Bjørn 14.11.2026).
- **V14** Andre mål enn hele og halve meter, og diagonaler, på standarealet.
- **V15** Print, dekaler og diskfarger inn i dekorregisteret (trinn B1b og B2). Høydeadressen finnes for fargen på øvre
  felt (`/upper`, V20); print og dekaler ligger fortsatt per modul, med `Foil.upper` for øvre felt.
- **V18** Trinn i én vegg i skuffen (motoren regner allerede høyden per modul, `BuiltModule.raise`), og høy vegg bygget
  fra bunnen (92 i bunn, uten fot, topp 3040).
- Veggskuffen: velge flere felt samtidig, og velge felt (også øvre felt, V20) ved klikk i plan eller 3D (parkert).
- Snekret vegg som produkt, også som fysisk hinder for takdrager (T13) og på motoren (prismodell.md § 8).

## Tekstil

- **X7** Hjørne mellom rammer med ulik høyde. I dag kobles bare rammer med samme høyde (Bjørn 21.11.2026); spørsmål til
  Bjørn hvordan det skal bygges.
- **X7, M1** Tekstil i T: en kobling der en tekstilvegg møter midten av en annen. I dag stopper den mot rammens flate
  (X11). Bare aktuelt om det skal finnes en T-kobling.
- **X18** Tekstilramme hengt fra taket som et skilt (Bjørn 28.11.2026). En ramme som ikke står på gulvet, hører hjemme
  her (X14).
- **X19** Kobling mellom ramme og stolpe der en stående 43TX ligger utenpå 94 (brutto) og sperrer 520. I dag står
  plassholderen `kobling-tbd` uten pris (Bjørn 29.11.2026: til han har en ny løsning).
- **Tekstildør med overstykke** (Bjørn 6.12.2026, besluttet, bygges i neste PR): alt i 43TX. Døren kan stå hvor som
  helst i en tekstilvegg, som da deles i venstre og høyre ramme (karmene, kappet ved behov med kapptillegg, X9) og et
  overstykke. Dørblad 940 × 2090 (fast bredde), 20 mm over gulvet, 10 mm under overstykket og 5 mm mot karmen på hver
  side; overstykket er 950 bredt fra 2120 til veggens topp, så et høyere overstykke regnes av motoren. To hengsler
  400 (876 400 22) 150 mm inn fra topp og bunn, på karmens stående 43TX. Møter en vegg på hengselsiden, står en 94
  (2490 på fot, uten fotplate) som karm og utforing, så bladet går klar av veggen. Skjøter med gjennomgående bolt og
  505 (876 505 22) i motstående kanal: 2 i hver ende av overstykket, 2 der en ramme møter 94-en (bolt: plassholder til
  art.nr er kjent). Fotplate ved karmen står som før, bladet går over den. Standardsett i 2540 til fast katalogpris,
  høyere overstykke prises av motoren. Én trykkfil per ramme (blad, overstykke, hver karm).
- **Lager av tekstil** (Bjørn 6.12.2026): du tegner tekstilveggene, og appen kjenner igjen rommet som med Flex i dag,
  med D7 (fri slagside). Hjørner uten dør er 92LTX (X7), mot standvegger etter X11 og F1. Innvendig uten duk (X20)
  som standard. Målet er en tekstilmotor med samme funksjoner som Flex-veggene.
- Tekstildør senere: utenpåliggende lås, frittstående dør (94 på hengselsiden med fotplate), 94 med glatt kant der
  stolpen er synlig, og forheng i tekstilvegg (på vent).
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

## Plassholdere som venter på ekte tall

Bygget med en plassholder; regelen står, men tallet eller art.nr. er ikke kjent.

- Art.nr: skrue M5 × 10 i bruen mellom tekstilramme og disk (K24), øyebolt M5 (S9), gjennomgående øyebolt for 43TX (X14), korte moduler 6121–6123 (V1), forhøyning 6124 (V22).
- Tider til de er målt: K9 (disk bygget på stedet), K17 (skyvedør), K19.

## Kost og pris

- Kuber (frittstående eller hengende fra taket). Ikke et veggprodukt.
- Kalkylepanelet: korte navn laget av seg selv, husket sortering, «Vis som kunde» og markering per modul for vegg,
  takdrager og gulv (i dag går de på gruppen). Brukere finnes ikke ennå, så panelet viser alltid selgerens visning
  (`AUDIENCE` i `ui/calc/view.ts`).
- `Pos.` som kolonne i kalkylepanelet. Panelet markerer i planen gjennom posisjonsnumrene, men viser dem ikke.
- Kostgrunnlaget: riktig kurs SEK–NOK og frakt per bestilling; ekte levetid, bruk per år, påslag for indirekte kost og
  lønnsindeks; om fortolling fra Sverige gir kost utover frakt (regnskap).

## Fra OMS senere

Appen eier alle kostnader, priser og tider i dag. OMS blir en kilde appen leser fra.

- Standtype og kjøpt areal (så valget av standtype faller bort), og arrangørens farge fra prosjektet.
- Lagerstatus mens det tegnes, fulgt per prosjekt.
- Kunderabatter og prislister per kunde eller messe.
- Ramme (leie) og trykk (salg) solgt hver for seg, så faste kunder kan leie rammen på nytt.
- Kostgrunnlaget hentet fra OMS i stedet for fra fil, og bruk per år per artikkel når historikken finnes.
- Samlet plukkliste for et helt arrangement (P4).
- Tegningen som oppskrift: artikler og koordinater lagret med tilbudet gjennom hele systemet.

## Verktøy og visning

- Shift med trykk midt i draget omarbeides likt for alle penner.
- Tøm i 3D.
- Pillens hode er skjult under 820 px bredde.
