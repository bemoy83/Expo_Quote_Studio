# Lagrekken

17.12.2026. Godkjent av Bjørn som del av planen for kodekvalitet (delplan C, «Som anbefalt»).

## Beslutning

Mappene under `src/` er lag i denne rekkefølgen:

```
foga → rules → domain → catalog → cost → pricing → calc → persistence → state → ui
```

En fil importerer bare fra sitt eget lag og lagene før det. `src/test/imports.test.ts` feiler på en import oppover og på
en sirkel. Unntak står i `ALLOWED_UP` i testen, og listen kan bare bli kortere. I dag har den ett: `foga/recipes.ts`
leser `rules/rules.ts`.

## Hvorfor

- Før planen gikk avhengighetene begge veier (17 brudd): `rules` og `foga` leste hverandre, `domain` leste `calc`, og
  `catalog` leste `persistence`. Da kan man ikke endre én del uten å kjenne alle.
- Med en fast rekkefølge kan et lag testes uten lagene over det, og et lag kan senere flyttes ut (for eksempel kalkylen
  til en tjeneste for OMS) uten å dra brukerflaten med seg.

## Konsekvenser

- Byggelogikk som lå i `domain/` og leste kalkylen, ligger nå i `calc/` (`calc/bom/`, `calc/built.ts`).
- En ny import oppover stoppes av testen. Rett den ved å flytte koden ned eller sende verdien inn som argument
  ([arkitektur.md](../arkitektur.md) §2).
