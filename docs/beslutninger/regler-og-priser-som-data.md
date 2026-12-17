# Regler og priser er data

17.12.2026. Godkjent av Bjørn som del av planen for kodekvalitet (delplan D, «Som anbefalt»). Andre beslutninger: [lagrekken](lagrekken.md), [kalkylen bygger én gang](kalkylen-bygger-en-gang.md), [filformatet beholder norske nøkler](filformat-norske-nokler.md).

## Beslutning

Kalkylen får alt den regner med som én parameter, et grunnlag (`calc/grunnlag.ts`): byggeregler, katalog, kostgrunnlag,
prisartikler og en kode. Ingen fil i `calc/` eller `domain/` leser regler fra en global variabel.

## Hvorfor

- Et tilbud skal kunne regnes på nytt med de reglene og prisene det ble laget med, også etter at et tall er endret.
- Når OMS kobles på, kan en kunde eller en dato ha sitt eget grunnlag. Det krever at grunnlaget er en verdi som sendes inn,
  ikke en tilstand appen har.
- En regel som leses globalt, kan ikke testes med en annen verdi uten å endre den for alle. Feilen i X7
  (hjørnestolpen fulgte ikke vegghøyden for tekstil, rettet i PR #461) kom av en slik standardverdi.

## Grensen mot systemmål

Målene skissen er tegnet i (`rules/measures.ts`) er ikke en del av det et grunnlag kan velge. De er hva Foga-delene er, og
en skisse betyr det samme bare når de står fast. Et grunnlag med andre systemmål avvises.

## Konsekvenser

- Hver funksjon i kalkylen som trenger en regel, tar den som argument. TypeScript finner hvert sted som mangler den.
- Et nytt grunnlag har ny kode. Det som lagres per grunnlag (cache, og senere tilbudet), bruker koden.
- Å vise samme stand regnet med to grunnlag ved siden av hverandre er nå en liten jobb, men er ikke bygget (ikke-bygget.md).
