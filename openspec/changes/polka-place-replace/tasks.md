## Implementation

- [x] 1. Door: `Carried`, `PageDrop` in `kitBook.ts`, `BOOK_MODULES`, `kitBook.test.ts`.
- [x] 2. `spread/dropPlaces.ts` + test: frame / page / full / gap targets, no end gaps, the kit's words.
- [x] 3. `spread/placeOps.ts` + test: place, replace, swap, unplace, fillSpread, insertSpreadWithAssets; cap 6.
- [x] 4. `spread/useCarry.ts` + test: tray and frame carry, release, Esc back, lit and source marks.
- [x] 5. `spread/CarryLayer.tsx` in `SpreadHost.tsx` and `slots/Plan.tsx`: `Carried`, `PageDrop`, `InsertLine`.
- [x] 6. `e2e/polka-place-replace.spec.ts`: D1–D7 at both sizes.

## Manual test scenarios

1. Spread 2–3: drag a tray tile onto an empty frame, onto a filled one, a frame's photo onto another; Esc mid-drag.
2. Whole book: drag three tiles between two spreads; no line before page 1 or after the last page.

manual-qa: both scenarios stopped at the harness's `editor-shell` gate (the polka screen has none), before any drag. Covered instead by `e2e/polka-place-replace.spec.ts` at 1440×900 and 1024×768: scenario 1 by D1, D5 and D7; scenario 2 by D3 (gap line, no end gaps). 16 passed locally.
