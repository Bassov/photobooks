## Implementation

- [ ] 1. `spreadPanel.ts`: `masterChoices(list)`, drop the one-row `MASTERS`, `MASTER_GRID.B`; `FramePanel.tsx` feeds the book's masters.
- [ ] 2. `spreads.ts` / `demo/book.ts`: `DesignSpread.master` is any master; `designSpreadOf` keeps it; `masterItemsOf(open, index, master)`.
- [ ] 3. `DesignDemo.tsx`: the drawn spread's master and items follow the panel's master.
- [ ] 4. Unit tests (`spreadPanel.test.ts`, `demo/book.test.ts`) and `e2e/kit-next-demo-fix-master-list.spec.ts`.

## Manual test scenarios

1. `#/demo` › Design, nothing selected: `Master` lists `A Default`, `B Chapter opener`, `None`.
2. Pick `B`: running heads and page numbers go; Whole book: the spread's tag reads `B`; back in Design the select reads `B`; pick `A`: heads come back.
