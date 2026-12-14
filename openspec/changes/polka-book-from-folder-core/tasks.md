## Implementation

- [x] 1. Move `importPickedFolder` into `src/editor/session/bookFromFolder.ts` as `importFolderIntoBook`; `useChromeImport` calls it. (`bookFromFolder.test.ts` "importFolderIntoBook"; `useChromeImport.*.test.tsx`; e2e `filmstrip*` + `photo-id-reopen-rescan` 48/48 unedited)
- [x] 2. `makeBookFromFolder` (scan first, `no-photos`, free title, A5 portrait, bind + import) and `changePhotoFolder`. (`bookFromFolder.test.ts`)
- [x] 3. `rescanPhotoFolderNow` in `photoRootSession.ts`; `checkForNewPhotos` counts added photos. (`photoRootSession.test.ts`, `bookFromFolder.test.ts`)
- [x] 4. Test API `makeBookFromFiles(name, files)` with test fixtures. (`projectSession.ts`; `bookFromFolder.test.ts` "makeBookFromFiles")
- [x] 5. Unit tests for the Done-when cases. (7b33e3b2, d5bbd2e4)

## Manual test scenarios

N/A (no UI; the old import specs cover the moved path).
