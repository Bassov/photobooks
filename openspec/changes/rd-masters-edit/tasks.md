## Implementation

- [x] 1. `EditBand` (`.k-band`): 40 tall ink band, the two sentences, `Done` 60 × 26 (e2e ME01, cc2416d8)
- [x] 2. `SpreadBar` pager handlers (optional `onPrevious`, `onNext`, `isFirst`, `isLast`); `masterGrid` export (e2e pager test; kit-next-design-\* green)
- [x] 3. `MasterSurface`: frame without the photos line, band, `DesignSurface` with the master's grid and its texts, pager `Master A` (e2e ME01, ME02)
- [x] 4. `tagDemo` `onEdit` / `back`; `EditDemo` opening from the row and a tag's menu, `Done` / Esc / `Whole book` back with focus (e2e Done / Esc and tag tests; kit-next-masters-\* green)
- [x] 5. Scenarios ME01 `Master A`, ME02 `Master B`; `parent-spreads` renamed "Editing a master"; the not-built pin moves to `master-items` (kit-next-pages green)
- [x] 6. `e2e/kit-next-masters-edit.spec.ts` (5 tests green)

## Manual test scenarios

1. `#/full/parent-spreads?scenario=Master%20A` at 1440 × 900: the band, the spread at Fit, the pager `Master A`; `›` shows B, `Done` the whole book.
2. From the whole book: click master B in the row, then Esc: focus is back on B's cell; a tag's `Edit master A`, then `Done`: focus on that tag.

- OK 1: walked by `e2e/kit-next-masters-edit.spec.ts` ME01, ME02 and the pager test at 1440 × 900 (boxes, colours, band paint); the agent's manual-qa drives the product editor, not the kit.
- OK 2: walked by the same spec's Done / Esc / Enter / `Whole book` test and the tag test (focus back on the opener).
- OK kit: `pnpm uikit:build && pnpm uikit:qa:quick` 63 passed, 0 console errors.
