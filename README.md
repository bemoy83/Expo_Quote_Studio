# Expo Quote Studio · Standskisse

Et internt salgsverktøy for messestander. Selgeren tegner standen (vegger, bakrom, gulv, møbler, disker,
tekstilvegger), sammenligner opptil fire varianter og sender et veiledende tilbud. Appen regner kalkyle, tilbud og
arbeidsordre (plukkliste for montøren) fra det som er tegnet. Alt er bygget i Foga System.

Det er en nettapp uten server. Skissen lagres i nettleseren (`localStorage`) og som skissefiler (JSON), og appen
publiseres på GitHub Pages.

## Kom i gang

Node 22 (`.nvmrc`).

```sh
npm install
npm run dev              # appen
npm test                 # logikktester (node) og komponenttester (jsdom)
npm run lint             # oxlint; en advarsel stopper bygget
npm run build
node scripts/smoke.mjs   # det bygde appen i Chromium med hver eksempelskisse (CI kjører den før utrulling)
npm run format           # Prettier; CI sjekker med npm run format:check
```

Koden er formatert med Prettier i én commit. Kjør `git config blame.ignoreRevsFile .git-blame-ignore-revs` én gang,
så viser `git blame` hvem som skrev linjen, ikke formateringen.

Skjermbilder og pekerbevis for refaktorering står i [docs/kodekart.md](docs/kodekart.md) under «Sikkerhetsnett».

## Slik er koden bygd

Mappene under `src/` er lag. Et lag bruker bare lagene før seg (testen `src/test/imports.test.ts` passer på det):

```
foga → rules → domain → catalog → cost → pricing → calc → persistence → state → ui
```

| Mappe | Hva |
|---|---|
| `foga/` | Foga System: profiler, oppskrifter, seksjoner, deler |
| `rules/` | Byggereglene som data, og systemmålene (`measures.ts`) |
| `domain/` | Standen: typer og rene funksjoner for vegger, tekstil, rom, disker, møbler |
| `catalog/` | Produktene, variantene og grupperingen |
| `cost/` | Kostmotoren og kostgrunnlaget |
| `pricing/` | Pris fra kost og DG-mål |
| `calc/` | Kalkylen: bygger standen én gang og gir linjer, summer, stykkliste og produksjon |
| `persistence/` | Skissefilen (med migreringer), lagring i nettleseren, CSV |
| `state/` | Skissen med angre og gjør om, som lager |
| `ui/` | React: plan, 3D, skuffer, kalkylepanel, tilbud, arbeidsordre, kostgrunnlag |

Kalkylen bygger standen, og plan, 3D, tilbud og arbeidsordre leser det den bygde. De regner aldri en regel selv.

## Dokumentasjon

| Fil | Hva |
|---|---|
| [docs/kodekart.md](docs/kodekart.md) | Hvor koden for hvert produkt ligger |
| [docs/arkitektur.md](docs/arkitektur.md) | Lagene, grunnlaget, feilkoder, lageret for skissen |
| [docs/ordliste.md](docs/ordliste.md) | Ordene i domenet med kodenavnet ved siden av, og navneregelen |
| [docs/beslutninger/](docs/beslutninger/) | Beslutninger (ADR) og hvorfor |
| [docs/byggeregler.md](docs/byggeregler.md) | Byggereglene som er bygget, med kode og test per regel |
| [docs/ikke-bygget.md](docs/ikke-bygget.md) | Alt som er bestemt eller ønsket, men ikke bygget |
| [docs/foga-system.md](docs/foga-system.md) | Hvordan Foga System virker |
| [docs/vegger.md](docs/vegger.md) | Standvegger, innervegger og romvegger |
| [docs/prismodell.md](docs/prismodell.md), [docs/kostmodell.md](docs/kostmodell.md) | Pris og kost |

## Priser

Ekte innkjøpspriser skal aldri inn i repoet. `src/test/priceGuard.test.ts` feiler på en fil som ser ut som Foga-prislisten
eller et ekte kostgrunnlag, og `.gitignore` holder slike filer ute. Repoet har bare eksempelpriser.

## Utrulling

`.github/workflows/deploy.yml` kjører `npm audit` (kritisk), lint, tester, bygg og røyktest på hver pull request, og
ruller `main` ut til GitHub Pages. Slås på én gang under Settings → Pages → Source: GitHub Actions.
