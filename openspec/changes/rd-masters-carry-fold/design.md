## Decisions

1. `useCarry` carries photos only (its sources, targets and way back are photos'); not edited, `masters/demo/useMasterCarry.ts` follows its pattern for a master.
2. `CarriedMaster` reuses `Carried`'s stylesheet and `CarriedBox` around `MasterPaper`.
3. `FlatplanCell` takes `take`; `Flatplan` reads it from `FlatplanTakeContext`, because `BookDemo` sits between the demo and `Flatplan`. While taking, no paper lifts and the tags stay.
4. Only spreads without the carried master take it; the drop is `TagDemo.choose`.
5. The fold lives in `MastersBook.folded`, so a return from a master keeps it.

## Touch-set & Test Plan

| Path                                                            |
| --------------------------------------------------------------- |
| `uikit/next/src/masters/demo/useMasterCarry.ts`                 |
| `uikit/next/src/masters/CarriedMaster/CarriedMaster.tsx`        |
| `uikit/next/src/masters/CarriedMaster/CarriedMaster.css`        |
| `uikit/next/src/masters/MastersRow/MastersRow.tsx`              |
| `uikit/next/src/masters/MastersRow/MastersRow.css`              |
| `uikit/next/src/masters/demo/TagDemo.tsx`                       |
| `uikit/next/src/masters/demo/masterOps.ts`                      |
| `uikit/next/src/masters/demo/EditDemo.tsx`                      |
| `uikit/next/src/book/Flatplan/Flatplan.tsx`                     |
| `uikit/next/src/book/Flatplan/take.ts`                          |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.tsx`             |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.css`             |
| `uikit/next/src/masters/scenarios/masters-row/04-carry-fold.ts` |
| `e2e/kit-next-masters-carry-fold.spec.ts`                       |

No quality-gate config edits. Tests: e2e (MR08 numbers + yellow paint probe, drop / Esc / cover / same master; MR09 numbers, underline, fold kept). Tokens: `--yellow`, `--shadow-lifted`.
