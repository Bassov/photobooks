## Implementation

- [ ] 1. `EditBand` (`.k-band`): 40 tall ink band, the two sentences, `Done` 60 × 26
- [ ] 2. `SpreadBar` pager handlers (optional `onPrevious`, `onNext`, `isFirst`, `isLast`); `masterGrid` export
- [ ] 3. `MasterSurface`: frame without the photos line, band, `DesignSurface` with the master's grid and its texts, pager `Master A`
- [ ] 4. `tagDemo` `onEdit` / `back`; `EditDemo` opening from the row and a tag's menu, `Done` / Esc / `Whole book` back with focus
- [ ] 5. Scenarios ME01 `Master A`, ME02 `Master B`; `parent-spreads` renamed "Editing a master"; the not-built pin moves to `master-items`
- [ ] 6. `e2e/kit-next-masters-edit.spec.ts`

## Manual test scenarios

1. `#/full/parent-spreads?scenario=Master%20A` at 1440 × 900: the band, the spread at Fit, the pager `Master A`; `›` shows B, `Done` the whole book.
2. From the whole book: click master B in the row, then Esc: focus is back on B's cell; a tag's `Edit master A`, then `Done`: focus on that tag.
