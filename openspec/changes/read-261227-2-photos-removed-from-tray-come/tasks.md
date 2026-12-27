## Implementation

- [x] 1. Failing tests first: Done-when rescan test and the caller tests (`src/editor/removedPhotosRescan.test.ts`: 5 of 6 failed on main; `src/editor/photoRootSession.test.ts` "photos removed from the tray").
- [x] 2. Core: `removedPhotos` field, recording in `removeManyFromGallery`, `keepOut: false`, `forgetRemovedPhotos` op, `removedPhotoMatcher` (`src/core/ops/removedPhotos.test.ts`).
- [x] 3. Store: `removeFailedImportAssets` keeps nothing out (`src/editor/bookStore.ts`); forget through the op (`src/editor/photoRootSession.ts`); tests `src/editor/bookStore.deadRefs.test.ts` (unchanged, green) and `src/editor/removedPhotosRescan.test.ts`.
- [x] 4. Rescan filter in `startFolderRescan`; forget rows on Change photo folder… (same and other folder) — tests in `src/editor/photoRootSession.test.ts`.
- [x] 5. #1510 leftovers in `dropTakenOverRead` / `endStoppedRead`, each with a test (`src/editor/session/changeFolderMidRead.test.ts`; both fail without the fix).

## Manual test scenarios

N/A in the browser (task: "Browser check: N/A (shown by the test)"); the User: states (one, many, all removed, a changed file, another book, the same folder again) are covered by unit tests over the real rescan.
