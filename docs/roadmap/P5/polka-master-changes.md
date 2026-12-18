# polka-master-changes

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-master-changes
Status: done

## Scope

P33b of Designer Spec `rd-prod-w4` §8 (Must I4 and the list part of I9: `parent-overrides` rows), lane
`master-items`, after P33a (#1336), P31c (#1313) and P33c (#1341). UI ref: kit `master-items` (the list
scenarios). D8: no interface size, no 125/150 % checks.

- [ ] `masters/items/changes.ts` (+ test): a spread's `Changed on this spread` rows by the kit's `changeRows` —
      changed items in the master's order, then hidden ones, then guides; words by `changeWord` (`moved`, `edited`,
      `moved, edited`, `changed`), guides `Guide at 14 mm, across` / `… down`, hidden `hidden`.
- [ ] `masters/SectionHost.tsx`: the rows; a row's button → `resetParentItem`, focus to the next row else `Edit
master`; a row under the pointer or in focus shows its item's 1 px line (`ItemsLayer`); `Reset to master` →
      `resetSpreadToParent`, toast `Pages 7–8 follow master A again` with `Undo`.
- [ ] The tag's `changed` count (`TagHost`) and P31b's kept count read the same list.
- [ ] `e2e/polka-master-changes.spec.ts`: I4 and the list part of I9.
- **Browser check:** pages 6–7 in Design with changed, hidden and guide rows; hover, reset, Reset to master, Undo.
