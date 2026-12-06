## Implementation

- [ ] 1. `MasterPaper` (A, B, a new master) with `GridUnder`, heads, chips, title
- [ ] 2. `MastersRow` (open, folded), `MasterCell` (rest, hover), `NewMasterCell` (rest, hover, focus; adds the next letter), the wrap
- [ ] 3. `Flatplan` `above` in Design; `BookStart.above` in `BookDemo`; `demo/state.ts` `usesOf`, `rowOf`
- [ ] 4. Scenarios MR01 `Masters row`, MR02 `Under the pointer`
- [ ] 5. `e2e/kit-next-masters-row.spec.ts`

## Manual test scenarios

1. `/uikit/next/#/full/masters-row?scenario=Masters%20row` at 1440 × 900: the row above the whole book with A, B and `New master`; hover lifts a master; the head folds the row to `2 masters`; `New master` adds C `not used yet`.
2. `?scenario=Under%20the%20pointer`: master A drawn lifted until the pointer moves.
