## Decisions

1. Field: `book.removedPhotos?: { sourceRootId, relativePath, byteSize?, mtimeMs? }[]` (Zod, optional, no version bump). One row per folder + path; a newer removal of the same path replaces it.
2. Recording lives in the core op: `removeManyFromGallery` / `removeFromGallery` write a row for each removed asset with a folder and path. Removals that are not the user's (`removeFailedImportAssets`: vanished files, failed decodes, Change photo folder… clearing the old folder, a taken-over read) pass `keepOut: false`. The tray (`useRemove`) and the Missing panel keep their dispatch as is; a Missing-panel Remove keeps the file out too if it comes back unchanged (deliberate: the user removed it).
3. A row matches a scanned file of the same folder and path when its size and date are equal (a side the row lacks matches anything). Other size or date = a new photo.
4. Filter in one place: `startFolderRescan` drops matching entries from the manifest list, the scanned list (after the entry index is saved, so the index still describes the folder) and so from priority/lazy work. All rescan callers go through it: the restore paths, Allow access, `rescanPhotoFolderNow` (and `checkForNewPhotos`, which counts gallery ids).
5. Way back: a new op `forgetRemovedPhotos { sourceRootId }` (not an undo step, keeps history). `regrantSamePhotoFolder` (Change photo folder… on the same folder) forgets the root's rows before its rescan; Change photo folder… to another folder forgets the old root's rows with its tiles.
6. Undo: the field is outside `HistorySnapshot`, so Undo/Redo neither restore a removed photo nor drop a row.
7. #1510 leftovers: `batchedReadOwner` keeps its start book id; `dropTakenOverRead` clears only while that book is open; `endStoppedRead` calls `onProgress(null)` only when the read was not taken over.

## Touch-set & Test Plan

| File                                  | Why                                                             |
| ------------------------------------- | --------------------------------------------------------------- |
| `src/core/schema.ts`                  | optional `removedPhotos`                                        |
| `src/core/ops/gallery.ts`             | record rows; `forgetRemovedPhotos`; `isRemovedPhoto`            |
| `src/core/ops/applyBookOp.ts`         | op fields / new op                                              |
| `src/core/index.ts`                   | exports                                                         |
| `src/editor/bookHistory.ts`           | new op not a step                                               |
| `src/polka/editor/frame/stepWords.ts` | new op has no word (table must be full)                         |
| `src/editor/bookStore.ts`             | `removeFailedImportAssets` keepOut false; `forgetRemovedPhotos` |
| `src/editor/photoRootSession.ts`      | filter in rescan; forget on Change folder; #1510 leftovers      |
| `openspec/specs/book-core/spec.md`    | delta                                                           |

- Tests: `src/core/ops/removedPhotos.test.ts` (ops + parse without field), `src/editor/removedPhotosRescan.test.ts` (Done-when, many, all, changed file, other book, Undo), `src/editor/photoRootSession.test.ts` (rescanPhotoFolderNow/checkForNewPhotos, restore, same folder again), `src/editor/session/changeFolderMidRead.test.ts` (leftovers); op-table tests `src/editor/bookHistoryOps.test.ts`, `src/polka/editor/frame/stepWords.test.ts` name the new op. The reference model `src/core/testing/bookModel.ts` tracks gallery and placements only, so it stays as is.
