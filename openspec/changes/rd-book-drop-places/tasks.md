## Implementation

- [x] 1. `DropWord`, `PageDrop`, `InsertLine` components with their CSS
- [x] 2. `demo/dropPlaces.ts`: `relaid(n)`, white pages, the six-photo rule, `gapAt`
- [x] 3. `useCarry`: page, gap, cover, full targets; selector `over` for scenarios
- [x] 4. `SpreadPaper` / `SpreadOnTable` page drops; `Flatplan` / `FlatplanCell` line, aside, cover target, hover row away while carrying
- [x] 5. Drops: `useArrange` relayout step, `bookOps` add-to-spread and new spread with Undo, cover photo, toasts in `BookDemo`
- [x] 6. Scenarios DP04, DP05, DP07 (`scenarios/drag-place-replace/04-drop-places.ts`)
- [x] 7. `e2e/kit-next-book-drop-places.spec.ts`

## Manual test scenarios

1. DP04: pages 11–12, the white left page lit with `Add here`; click → two photos laid out, toast, `Undo` restores. OK (e2e `kit-next-book-drop-places` DP04 tests; kit qa:quick 63 passed).
2. DP05: whole book, line between 13–14 and 15–16 with `New spread`, cells aside; click → new spread 15–16. OK (e2e DP05 line + gap-drop tests).
3. DP07: full spread, no mark; click → photo back, six-photo toast. OK (e2e DP07 test).
4. Whole book: a tray photo over the Cover cell lights it; drop sets the cover photo. OK (e2e cover-target test). Agent manual-qa cannot drive the kit; evidence is the real-pointer e2e at 1440 × 900.
