## Implementation

- [ ] 1. `dropDeadAssetRefs` + load note in `src/core/deadRefs.ts`, shared unplace loop in `src/core/ops/gallery.ts` (unit tests).
- [ ] 2. `parseBook` empties dead references; `serializeBook` writes none (damaged-book fixture test).
- [ ] 3. `moveHistory` drops dead references on Undo/Redo; unit test per removal path and a property test.
- [ ] 4. The count crosses the book-load worker; opening a repaired book says how many photos can’t be found.
- [ ] 5. e2e: place, take off, remove, Undo/Redo, reload (page and cover); a damaged book opens.

## Manual test scenarios

1. Place a photo on a page, Undo, remove it from the tray, Redo/Undo several times, reload: the book opens with all pages.
2. Same with the front cover photo.
3. Open a book saved with a dead reference: it opens, the frame is empty, the status names the missing photo.
