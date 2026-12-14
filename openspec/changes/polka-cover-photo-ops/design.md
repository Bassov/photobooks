## Decisions

1. Ops (in `BookOp`): `setCoverCrop { crop, gesture?, turn? }`, `removeCoverPhoto`, `setEndpaperCrop { side, crop, gesture?, turn? }`. Pure functions in `cover.ts`; `applyBookOp` routes them.
2. Crops are normalised like `setCrop` (`ops/crop.ts`): zoom in `[1, MAX_CROP_ZOOM]`, centre in `[0, 1]`, turns mod 4, straighten in ±45, zero turns / angle and false flips absent. No photo on the target, or an equal crop → the same book.
3. Endpaper crop: the named side; both sides when `settings.endpapers.same` (they show one photo, as `setEndpaperPhoto` mirrors).
4. Turn: in the crop, as a frame's — the caller computes it with `turnedCrop` (`photoRotate.ts`) and sends `turn: true`. No `rotateCoverPhoto`.
5. History: `Crop photo` (coalesce `coverCrop:<gesture>` / `endpaperCrop:<side>:<gesture>`; no gesture → own step), `Rotate photo` when `turn` (never coalesced), `Remove photo`. The gesture id is minted on press and kept to release, so two drags are two steps.

## Touch-set & Test Plan

| File                                       | Why                                                |
| ------------------------------------------ | -------------------------------------------------- |
| `src/core/cover.ts`                        | crop / remove functions                            |
| `src/core/ops/applyBookOp.ts`              | op types + routing                                 |
| `src/editor/bookHistory.ts`                | words + coalescing                                 |
| `src/core/coverPhotoOps.test.ts`           | op tests (new file; existing cover tests unedited) |
| `src/editor/bookHistoryCoverPhoto.test.ts` | gesture, word, undo / redo (new file)              |
| `src/editor/bookHistoryOps.test.ts`        | the full op-type record gains three rows           |

- Reuse: `MAX_CROP_ZOOM`, `turnedCrop`, `recordStep` / `undoStep` / `redoStep`.
- Tests: unit only (no UI, no e2e).
