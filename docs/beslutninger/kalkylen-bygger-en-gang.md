# Kalkylen bygger standen én gang

28.11.2026 (Bjørn), skrevet ned 17.12.2026 som del av planen for kodekvalitet (delplan C).

## Beslutning

Kalkylen (`calc/`) bygger standen: moduler, seksjoner, takdragere, støtte, tekstilrammer, stolper og felt. Plan, 3D,
skuffer, tilbud og arbeidsordre leser det den bygde (`CalcResult.built`, `CalcResult.production`) og regner aldri en
byggeregel selv.

## Hvorfor

- Når plan og 3D regnet hver sin vei, kunne de vise noe annet enn det kalkylen priset. Et eksempel: et hjørne der
  planen hadde én stolpe og 3D to (rettet 16.12.2026).
- En regel som står ett sted, endres ett sted og testes ett sted.

## Konsekvenser

- En ny visning henter det den trenger fra kalkylens resultat. Mangler det noe, legges det til der (som
  `Production.cornerAt` for 92LTX-hjørnene).
- Visningene kan fortsatt bruke den felles geometrien i `domain/` (punkter, felt-rektangler) for å tegne og treffe.
- Det som ennå regnes i visningen, står som avvik i PR-ene for delplan F.
