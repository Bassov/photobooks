## Implementation

- [x] 1. `masters/mastersModel.ts` + `masters/state/fold.ts` with unit tests.
- [x] 2. `masters/rowActions.ts` with unit tests (ops sent, toast, Undo).
- [x] 3. `masters/RowHost.tsx` + `slots/Masters.tsx` (`MastersAbove`, photos out on mount; no `masterTag` until P31b, design 1) with unit tests.
- [x] 4. `plan/PlanHost.tsx`: `mode`, `above`.
- [x] 5. `e2e/polka-masters-row.spec.ts`: M1–M3 with paint checks.

## Manual test scenarios

1. `?ui=polka&testLibrary`, Design on the whole book: the Masters row with `New master`; New master twice, rename B, make B default (sentence), delete A (toast, Undo), Del on default (sentence), fold + reload; Arrange: no row.

manual-qa: problem — expected editor-shell visible / observed missing (the harness waits for the prod shell; polka draws none). Covered instead by `e2e/polka-masters-row.spec.ts` (5 passed: M1 sizes/wrap/paint, M2 actions + toast Undo + default sentence, M3 keys + fold after reload + photos out) and `test:e2e:changed:quiet` (9 related passed).
