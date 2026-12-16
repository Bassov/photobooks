## Implementation

- [x] 1. `masters/useApplyMaster.ts` + unit tests: copies count, `setSpreadParent`, `keptSentence` toast with Undo
      keyed `master:<spreadId>`, n = 0 says nothing and takes the spread's standing toast away
      (`useApplyMaster.test.ts`).
- [x] 2. `masters/TagHost.tsx` + unit tests: kit `TagMenu` per spread (masters, `None`, tick, no last row without a
      master); `masters/masterTag.ts` (a `.tsx` slot cannot export a function: react-refresh); `PlanHost`
      `tag={masterTag}` (`TagHost.test.tsx`).
- [x] 3. `masters/CarryHost.tsx` + unit tests: `useMasterCarry`, `RowHost` `source` / `onCarry`, `CarriedMaster`
      with `MasterThumb`; drop applies; Esc / nothing → back, no step; `MastersAbove` draws it
      (`CarryHost.test.tsx`).
- [x] 4. `e2e/polka-master-tags.spec.ts`: T4, T6, T7, T8, T9 with paint checks against the kit (7 passed).

## Manual test scenarios

1. Open a book in Design: every spread cell's label row has its master tag; Arrange has none.
2. Open a tag's menu, pick another master on a spread with changed items: the toast's sentence and Undo.
3. Carry master B from the row onto a spread: it applies; Esc mid-carry flies it back.

manual-qa (blocked by the harness, not the feature: the welcome screen's header intercepts the `start-session`
click):

- problem 1: locator.click timeout on `start-session` (welcome header intercepts pointer events) — covered by e2e T6
- problem 2: same timeout — covered by e2e T7
- problem 3: editor-shell never mounted — covered by e2e T4
