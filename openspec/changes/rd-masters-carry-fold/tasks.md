## Implementation

- [ ] 1. `useMasterCarry` + `CarriedMaster` (132 wide, −2°, chip, lifted shadow, back flight)
- [ ] 2. `MastersRow`: press on a master's paper carries it; `source` at 32 %, no shadow; `onFoldedChange`
- [ ] 3. `FlatplanCell` `take` + `Flatplan` take context: yellow outline, `Use master B`, nothing lifts while taking
- [ ] 4. `TagDemo`: wiring, status line `Master B in hand…`, drop → `choose`; fold kept in `MastersBook`
- [ ] 5. Scenarios MR08 `Master carried`, MR09 `Row folded`
- [ ] 6. `e2e/kit-next-masters-carry-fold.spec.ts`

## Manual test scenarios

1. `#/full/masters-row?scenario=Master%20carried`: B faint in the row, its small picture in hand, pages 11–12 outlined yellow with `Use master B`, the status line; click → the tag reads B.
2. `#/full/masters-row?scenario=Row%20folded`: the row 35 tall, `2 masters`; open master A from a tag, `Done`: still folded.
