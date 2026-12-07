## Implementation

- [x] 1. `useMasterCarry` + `CarriedMaster` (132 wide, −2°, chip, lifted shadow, back flight) — `e2e/kit-next-masters-carry-fold.spec.ts` MR08 held
- [x] 2. `MastersRow`: press on a master's paper carries it; `source` at 32 %, no shadow; `onFoldedChange` — MR08 drag, MR09
- [x] 3. `FlatplanCell` `take` + `Flatplan` take context: yellow outline, `Use master B`, nothing lifts while taking — MR08 paint probe
- [x] 4. `TagDemo`: wiring, status line `Master B in hand…`, drop → `choose`; fold kept in `MastersBook` — MR08 drop / Esc / cover / same master, MR09 kept
- [x] 5. Scenarios MR08 `Master carried`, MR09 `Row folded` — `masters/scenarios/masters-row/04-carry-fold.ts`
- [x] 6. `e2e/kit-next-masters-carry-fold.spec.ts` — 4 tests green

## Manual test scenarios

1. `#/full/masters-row?scenario=Master%20carried`: B faint in the row, its small picture in hand, pages 11–12 outlined yellow with `Use master B`, the status line; click → the tag reads B.
2. `#/full/masters-row?scenario=Row%20folded`: the row 35 tall, `2 masters`; open master A from a tag, `Done`: still folded.
