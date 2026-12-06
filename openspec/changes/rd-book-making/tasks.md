## Implementation

- [ ] 1. `book/demo/making.ts`: phases, grid, boxes, landing and sort values, easing, `isHeld`
- [ ] 2. `book/Making/Making.tsx` + `.css`: the contact sheet, landing and sort motion, the sorting still
- [ ] 3. `book/Making/MakingDemo.tsx`: frame, tray reading row, status line, timeline, hold, Skip / key / click, the whole book and the toast
- [ ] 4. `TopBar` + `barDemo`: `Skip` first on the right, the making state driven by the demo
- [ ] 5. Scenarios BM01 `Reading`, BM02 `Sorting`
- [ ] 6. `e2e/kit-next-book-making.spec.ts`

## Manual test scenarios

1. `#/full/book-making?scenario=Reading`: photos land, sort, the whole book and the toast; Skip ends it at once.
2. `#/full/book-making?scenario=Sorting&hold=1`: the still holds half-way.
