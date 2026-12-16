## Implementation

- [ ] 1. `masters/useApplyMaster.ts` + unit tests: copies count, `setSpreadParent`, `keptSentence` toast with Undo
      keyed `master:<spreadId>`, n = 0 says nothing and takes the spread's standing toast away.
- [ ] 2. `masters/TagHost.tsx` + unit tests: kit `TagMenu` per spread (masters, `None`, tick, no last row without a
      master); `slots/Masters.tsx` `masterTag`; `PlanHost` `tag={masterTag}`.
- [ ] 3. `masters/CarryHost.tsx` + unit tests: `useMasterCarry`, `RowHost` `source` / `onCarry`, `CarriedMaster`
      with `MasterThumb`; drop applies; Esc / nothing → back, no step; `MastersAbove` draws it.
- [ ] 4. `e2e/polka-master-tags.spec.ts`: T4, T6, T7, T8, T9 with paint checks against the kit.

## Manual test scenarios

1. Open a book in Design: every spread cell's label row has its master tag; Arrange has none.
2. Open a tag's menu, pick another master on a spread with changed items: the toast's sentence and Undo.
3. Carry master B from the row onto a spread: it applies; Esc mid-carry flies it back.
