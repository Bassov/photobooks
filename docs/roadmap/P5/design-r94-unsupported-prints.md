# design-r94-unsupported-prints

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r94-unsupported-prints
Status: done

Round 94 M282 (phase P wave 1, fix in prod): the prod `?ui=polka` unsupported-browser screen draws no loose prints on the book, while the kit's `UnsupportedScreen` does. Source: Designer parity rd-prod-w1 p1 (`prod-unsup-no-api.png` vs `kit-unsup-no-api.png`). D8 override (Owner 2026-12-05): no interface size.

## Scope

- [x] `src/polka/screens/unsupported.tsx` passes `prints` to the kit's `UnsupportedScreen`: the same constant from `src/polka/start/prints.ts` the first run uses; every prod caller of `UnsupportedScreen` is fixed or listed in the PR body with a reason.
- [x] `e2e/polka-unsupported.spec.ts` stops leaving the prints out of its kit comparison: it counts `.pk-print` and compares their rects with the kit's.
- **Browser check:** `?ui=polka` unsupported screen, all three variants, 1440 × 900 and 390 wide: the loose prints sit on the book as in the kit.

## Musts

- M282 at 1440 × 900: 3 `.pk-print`, the first at 73.62, 507.35, 206.38 × 164.97 (±0.5 px); at 390 wide: 1 `.pk-print` at 33.66, 122.98, 110.16 × 88.05; same for all three variants.
- Paint check: `elementsFromPoint` at a print's centre hits the print.

## Done when

- M282 numbers pinned in `e2e/polka-unsupported.spec.ts` and green; `pnpm typecheck`, `pnpm deps`, `pnpm knip` green.

## Hard nos

- No edits to `uikit/**`, `src/polka/start/prints.ts`, other `src/polka/screens/*`, `src/polka/editor/**`, `src/polka/state/**`.
