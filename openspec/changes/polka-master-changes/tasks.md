## Implementation

- [x] 1. `masters/items/changes.ts`: `spreadChanges`, `keptCount`, `showChange` / `useShownChange` (`changes.test.ts`).
- [x] 2. `SectionHost.tsx`: rows, row reset, `Reset to master` toast with Undo, `onShow` (`SectionHost.test.tsx`).
- [x] 3. `TagHost.tsx` `changed` count and `useApplyMaster.ts` kept count read the list (`TagHost.test.tsx`,
      `useApplyMaster.test.ts`).
- [x] 4. `ItemsLayer.tsx`: the shown row's item draws its 1 px line (`ItemsLayer.test.tsx`).
- [x] 5. `e2e/polka-master-changes.spec.ts`: I4 and the list part of I9.

## Manual test scenarios

1. Pages 6–7 in Design with a moved and retyped head, a hidden page number and a moved guide: the Master section
   lists `Text, right moved, edited`, `Page number, left hidden`, `Guide at 14 mm, across moved`; the tag of 6–7 on
   the whole book counts the same rows.
2. Hover a row: its item shows the 1 px line; reset it: the next row's button takes focus.
3. `Reset to master`: the list goes, toast `Pages 6–7 follow master A again`; `Undo` brings the rows back.

`pnpm agent manual-qa` (2026-12-18): blocked at the welcome screen (`start-session` click intercepted by the welcome
header) for all three — a harness limit, not a defect. Covered instead by `e2e/polka-master-changes.spec.ts` (5
passed locally): 1 → "I4: rows by kind and order…", 2 → "row under the pointer or in focus…" and "row reset is one
step…", 3 → "Reset to master resets the spread…".
