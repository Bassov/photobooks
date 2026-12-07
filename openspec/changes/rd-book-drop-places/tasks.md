## Implementation

- [ ] 1. `DropWord`, `PageDrop`, `InsertLine` components with their CSS
- [ ] 2. `demo/dropPlaces.ts`: `relaid(n)`, white pages, the six-photo rule, `gapAt`
- [ ] 3. `useCarry`: page, gap, cover, full targets; selector `over` for scenarios
- [ ] 4. `SpreadPaper` / `SpreadOnTable` page drops; `Flatplan` / `FlatplanCell` line, aside, cover target, hover row away while carrying
- [ ] 5. Drops: `useArrange` relayout step, `bookOps` add-to-spread and new spread with Undo, cover photo, toasts in `BookDemo`
- [ ] 6. Scenarios DP04, DP05, DP07 (`scenarios/drag-place-replace/04-drop-places.ts`)
- [ ] 7. `e2e/kit-next-book-drop-places.spec.ts`

## Manual test scenarios

1. DP04: pages 11–12, the white left page lit with `Add here`; click → two photos laid out, toast, `Undo` restores.
2. DP05: whole book, line between 13–14 and 15–16 with `New spread`, cells aside; click → new spread 15–16.
3. DP07: full spread, no mark; click → photo back, six-photo toast.
4. Whole book: a tray photo over the Cover cell lights it; drop sets the cover photo.
