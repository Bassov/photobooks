## Implementation

- [x] 1. `dropDeadAssetRefs` + load note in `src/core/deadRefs.ts`, shared unplace loop in `src/core/ops/gallery.ts` (`src/core/deadRefs.test.ts`).
- [x] 2. `parseBook` empties dead references; `serializeBook` writes none (damaged-book fixture in `src/core/deadRefs.test.ts`; `src/core/parse.test.ts`).
- [x] 3. `moveHistory` drops dead references on Undo/Redo; unit test per removal path (`src/editor/bookStore.deadRefs.test.ts`) and a property test (`src/editor/bookStore.deadRefs.pbt.test.ts`).
- [x] 4. The count crosses the book-load worker; opening a repaired book says how many photos can’t be found on the table's status line (`bookLoadWorkerClient.test.ts`, `libraryActivation.test.ts`, `status.test.ts`).
- [x] 5. e2e `e2e/polka-undo-removed-photo.spec.ts`: page and cover with reload; a damaged book opens. All new tests fail with the fix turned off.

## Manual test scenarios

1. Page (Playwright walk, real photos from an OPFS folder `Trip`): a placed photo taken off its frame, removed with the tray's Delete, Ctrl Z / Ctrl Shift Z three times and Ctrl Z, Saved, reload: the frame stays empty, the book reopens with 4 of 4 spreads. Seen: `walk-page-before-reload.png`, `walk-page-after-reload.png`.
2. Cover: photo set on the front cover, Ctrl Z, removed in the tray (dialog confirmed), Ctrl Shift Z, Saved, reload: cover without a photo, page 1 "1 empty", all pages there. Seen: `walk-cover-after-reload.png`.
3. Damaged book (e2e `polka-undo-removed-photo.spec.ts` third test): r1 and the front cover naming a photo not in `assets`, reload: the book opens, r1 empty, the table's line reads "Book restored. 1 photo can’t be found; its place is empty"; the next save writes a clean book.
