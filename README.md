# Expo Quote Studio · Standskisse

Internal sales tool for expo stands: sketch the stand (walls, back rooms, floor, furniture, InFrame textile walls),
compare up to four variants and send an indicative quote. Web app, no server; state lives in `localStorage` and in
sketch files (JSON).

## Structure

```
src/
  domain/       pure types and functions: grid, walls, openings, floor, variants
  rules/        build rules as data (approved 30.10.2026). Change values here, never in calc
  catalog/      products, variants, prices (examples) and the art.nr the calc uses for system parts
  calc/         calc(variant, rules, catalog) → groups, lines, sums, key figures. InFrame production sizes
  foga/         Foga System engine: stand → Foga parts list (cut list + couplings). See docs/foga-system.md
  persistence/  sketch file format (versioned) and localStorage
```

The build system is Foga System; how it works is in `docs/foga-system.md`.
Everything decided or wanted but not built yet is listed in one place, `docs/ikke-bygget.md`.
Stand walls, inner walls and room walls (terms and what each may do) are locked in `docs/vegger.md`.

The stand model is the single source of truth. Plan, 3D, calc, quote and production are derived from it.
A room (bakrom, lager, møterom) is a `Room` with an orthogonal outline; its walls are derived and reuse stand walls.

## Develop

Node 22 (`.nvmrc`).

```
npm install
npm run dev      # app
npm test         # logic tests (node) and component tests (jsdom)
npm run lint     # oxlint; a warning stops the build too
npm run build
node scripts/smoke.mjs   # the built app in Chromium with every example sketch (CI runs it before deploy)
```

Real purchase prices never go in the repo: `src/test/priceGuard.test.ts` fails on a file that looks like the Foga price
list or a real kostgrunnlag, and `.gitignore` keeps such files out.

## Deploy

`.github/workflows/deploy.yml` runs `npm audit` (critical), lint, tests and build on every pull request and deploys `main` to GitHub Pages.
Enable it once under Settings → Pages → Source: GitHub Actions.
