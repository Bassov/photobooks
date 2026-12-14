## Implementation

- [ ] 1. Move `importPickedFolder` into `src/editor/session/bookFromFolder.ts` as `importFolderIntoBook`; `useChromeImport` calls it.
- [ ] 2. `makeBookFromFolder` (scan first, `no-photos`, free title, A5 portrait, bind + import) and `changePhotoFolder`.
- [ ] 3. `rescanPhotoFolderNow` in `photoRootSession.ts`; `checkForNewPhotos` counts added photos.
- [ ] 4. Test API `makeBookFromFiles(name, files)` with test fixtures.
- [ ] 5. Unit tests for the Done-when cases.

## Manual test scenarios

N/A (no UI; the old import specs cover the moved path).
