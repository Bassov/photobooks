## Implementation

- [x] 1. `MasterPaper` (A, B, a new master) with `GridUnder`, heads, chips, title (e18887d7; `e2e/kit-next-masters-row.spec.ts` papers painted)
- [x] 2. `MastersRow` (open, folded), `MasterCell` (rest, hover), `NewMasterCell` (rest, hover, focus; adds the next letter), the wrap (e18887d7; MR01, MR02 tests)
- [x] 3. `Flatplan` `above` in Design; `BookStart.above` in `BookDemo`; `demo/state.ts` `rowOf` (e18887d7; kit-next-book-* and masters-tags green)
- [x] 4. Scenarios MR01 `Masters row`, MR02 `Under the pointer` (e18887d7)
- [x] 5. `e2e/kit-next-masters-row.spec.ts` (6 tests green)

## Manual test scenarios

1. `/uikit/next/#/full/masters-row?scenario=Masters%20row` at 1440 × 900: the row above the whole book with A, B and `New master`; hover lifts a master; the head folds the row to `2 masters`; `New master` adds C `not used yet`.
2. `?scenario=Under%20the%20pointer`: master A drawn lifted until the pointer moves.

OK: kit-only change; agent manual-qa drives the prod editor, not the kit, so the walk is covered by `e2e/kit-next-masters-row.spec.ts` (6 tests: geometry, fold, `New master` adds C, hover lift, `New master` hover and focus, Arrange without the row, papers painted) and `pnpm uikit:qa:quick` (63 passed, 0 console errors).
