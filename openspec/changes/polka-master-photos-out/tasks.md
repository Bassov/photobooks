## Implementation

- [x] 1. `parentPhotosToSpreads` + shared `beneathOwn` in `src/core/parentSpreads.ts`; export from `src/core/index.ts` (`parentSpreads.photos.test.ts`).
- [x] 2. Op `moveParentPhotosToSpreads` in `src/core/ops/applyBookOp.ts` (`parentSpreads.photos.test.ts` C4 case).
- [x] 3. History: not a step, keeps the history (`bookHistory.ts` `clearsHistory`, `bookStore.ts`; `bookHistoryOps.test.ts`, `bookStore.history.test.ts`); `stepWords.ts` `null` line.
- [x] 4. Property tests: paints the same and idempotent; no parent photos → same book.

## Manual test scenarios

N/A: engine op with no caller (no UI).
