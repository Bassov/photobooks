## Implementation

- [x] 1. `book/demo/making.ts`: phases, grid, boxes, landing and sort values, easing, `isHeld` (422a2e1c)
- [x] 2. `book/Making/Making.tsx` + `.css`: the contact sheet, landing and sort motion, the sorting still (422a2e1c; e2e BM01 boxes, landing, paint)
- [x] 3. `book/Making/MakingDemo.tsx`: frame, tray reading row, status line, timeline, hold, Skip / key / click, the whole book and the toast (422a2e1c; e2e plays on, Skip / key / click)
- [x] 4. `TopBar` + `barDemo`: `Skip` first on the right, the making state driven by the demo (422a2e1c; e2e Skip box; `kit-next-frame-topbar` A04 green)
- [x] 5. Scenarios BM01 `Reading`, BM02 `Sorting` (422a2e1c)
- [x] 6. `e2e/kit-next-book-making.spec.ts` (8 tests green; book + frame specs 167 passed)

## Manual test scenarios

1. `#/full/book-making?scenario=Reading`: photos land, sort, the whole book and the toast; Skip ends it at once.
2. `#/full/book-making?scenario=Sorting&hold=1`: the still holds half-way.

OK (kit-only: agent manual-qa cannot drive the kit) — both walked by `e2e/kit-next-book-making.spec.ts` with real pointer and keys; `pnpm uikit:qa:quick` 63/63.
