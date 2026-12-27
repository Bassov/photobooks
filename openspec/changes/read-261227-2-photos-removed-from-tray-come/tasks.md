## Implementation

- [ ] 1. Failing tests first: Done-when rescan test and the caller tests.
- [ ] 2. Core: `removedPhotos` field, recording in `removeManyFromGallery`, `keepOut: false`, `forgetRemovedPhotos` op, `isRemovedPhoto`.
- [ ] 3. Store: `removeFailedImportAssets` keeps nothing out; `forgetRemovedPhotos` store call.
- [ ] 4. Rescan filter in `startFolderRescan`; forget rows on Change photo folder… (same and other folder).
- [ ] 5. #1510 leftovers in `dropTakenOverRead` / `endStoppedRead`, each with a test.

## Manual test scenarios

N/A in the browser (task: "Browser check: N/A (shown by the test)"); the User: states are covered by unit tests.
