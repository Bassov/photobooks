## Implementation

- [ ] 1. `masters/mastersModel.ts` + `masters/state/fold.ts` with unit tests.
- [ ] 2. `masters/rowActions.ts` with unit tests (ops sent, toast, Undo).
- [ ] 3. `masters/RowHost.tsx` + `slots/Masters.tsx` (`MastersAbove`, `masterTag`, photos out on mount) with unit tests.
- [ ] 4. `plan/PlanHost.tsx`: `mode`, `above`, `tag`.
- [ ] 5. `e2e/polka-masters-row.spec.ts`: M1–M3 with paint checks.

## Manual test scenarios

1. `?ui=polka&testLibrary`, Design on the whole book: the Masters row with `New master`; New master twice, rename B, make B default (sentence), delete A (toast, Undo), Del on default (sentence), fold + reload; Arrange: no row.
