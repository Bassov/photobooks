## Implementation

- [x] 1. `cover.ts`: `setCoverCrop`, `removeCoverPhoto`, `setEndpaperCrop` with crop normalisation; unit tests in `src/core/coverPhotoOps.test.ts` (324bf3c3).
- [x] 2. `applyBookOp.ts`: the three op types and their routing (`coverPhotoOps.test.ts` "applyBookOp routes the cover photo ops").
- [x] 3. `bookHistory.ts`: `Crop photo` / `Rotate photo` / `Remove photo` with the gesture coalesce keys; tests for one gesture = one step, turns in quarter steps, undo / redo in `src/editor/bookHistoryCoverPhoto.test.ts`.

## Manual test scenarios

N/A (no UI; P34d is the caller).
