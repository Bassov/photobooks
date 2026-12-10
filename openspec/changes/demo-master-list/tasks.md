## Implementation

- [x] 1. `spreadPanel.ts`: `masterChoices(list)`, drop the one-row `MASTERS`, `MASTER_GRID.B`; `FramePanel.tsx` feeds the book's masters. (`spreadPanel.test.ts`, commit 6dac6192)
- [x] 2. `spreads.ts` / `demo/book.ts`: `DesignSpread.master` is any master; `designSpreadOf` keeps it; `masterItemsOf(open, index, master)`. (`demo/book.test.ts`)
- [x] 3. `DesignDemo.tsx`: the drawn spread's master and items follow the panel's master. (`e2e/kit-next-demo-fix-master-list.spec.ts`)
- [x] 4. Unit tests (`spreadPanel.test.ts`, `demo/book.test.ts`) and `e2e/kit-next-demo-fix-master-list.spec.ts`.

## Manual test scenarios

1. `#/demo` › Design, nothing selected: `Master` lists `A Default`, `B Chapter opener`, `None`.
2. Pick `B`: running heads and page numbers go; Whole book: the spread's tag reads `B`; back in Design the select reads `B`; pick `A`: heads come back.

- OK 1–2: walked by `e2e/kit-next-demo-fix-master-list.spec.ts` at 1440×900 (pass, no console error); agent manual-qa does not drive the kit's `#/demo`, so the e2e walk and `pnpm uikit:qa:quick` (63 passed) stand in.
