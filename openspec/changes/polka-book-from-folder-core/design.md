## Decisions

1. `importFolderIntoBook(directory, knownFiles, replace, hooks, scanned)` is the hook's `importPickedFolder` moved
   verbatim. React stays out: `flushSync` and the busy flag come in as hooks (`flush`, `setBusy`), with inline /
   no-op defaults; the default error report is the hook's old `reportErrors`.
2. `makeBookFromFolder` hands its pre-scan to the import (`scanned`), so the folder is walked once. "Imports" =
   an accepted photo path that is not HEIC/HEIF (those only get a "not supported" tile).
3. The new book is bound with `replace: false` (the prior book's folder stays its own).
4. `rescanPhotoFolderNow()` (photoRootSession) recalls the bound handle, runs `startFolderRescan` with the lazy
   import and awaits the whole run; `checkForNewPhotos` counts gallery ids that are new.
5. `projectSession`'s test API loads the module with a dynamic import (no cycle).

## Touch-set & Test Plan

| Path                                          | Why                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------- |
| `src/editor/session/bookFromFolder.ts`        | new module                                                          |
| `src/editor/session/bookFromFolder.test.ts`   | unit tests                                                          |
| `src/editor/useChromeImport.tsx`              | calls the moved path                                                |
| `src/editor/useChromeImport.persist.test.tsx` | imports the moved status constant                                   |
| `src/editor/editorHardNos.test.ts`            | imports the moved status text                                       |
| `src/editor/photoRootSession.ts`              | `rescanPhotoFolderNow`: awaits the whole rescan for the added count |
| `src/editor/photoRootSession.test.ts`         | its tests                                                           |
| `src/editor/projectSession.ts`                | test API line + type                                                |

- Tests: unit for the Done-when cases; `useChromeImport.*.test.tsx` (import path only), `e2e/filmstrip*`, `photo-id-reopen-rescan`
  unedited.
