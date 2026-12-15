## Implementation

- [x] 1. `missingModel.ts` (+ test): rows, open store, remove ops, folder walk. (`missingModel.test.ts`)
- [x] 2. `ReviewHost.tsx` (+ test): kit `MissingReview` with Check again, Look in another folder, Relink, Stop, Remove; `MissingWatch`. (`ReviewHost.test.tsx`)
- [x] 3. `reviewSlot.tsx`: auto-detect watcher; `TrayHost.tsx` link → review; `shows.ts` `missing` line (+ tests). (`TrayHost.test.tsx`, `shows.test.ts`)
- [x] 4. `e2e/polka-missing-files.spec.ts`: X1–X5 (8 tests pass locally).

## Manual test scenarios

1. A book from a folder, two files moved out, reload: tray `2 missing`, cells `2 missing`, ▲ on frames; the link opens the review with two rows.
2. Files moved back, `Check the folder again`: the link and ▲ leave.
3. `Look in another folder…` with one file: `Found in …`, `Relink 1 photo`: one row left.
4. A row's cross: its frames empty, the row reads `in no frame`; one Undo puts the photo back.

manual-qa: problem — harness blocked at the welcome screen (`start-session` click intercepted by the header), not this change. Scenarios 1–4 are walked by `e2e/polka-missing-files.spec.ts` X1, X2, X3, X4 (all pass).
