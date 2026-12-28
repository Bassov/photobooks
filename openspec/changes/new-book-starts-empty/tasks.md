## Implementation

- [x] 1. `createAndImport` makes no making, no sort and no fill: a plain `folder` read, its progress on the tray's reading line (`src/editor/session/bookFromFolder.ts`; unit `a new book starts empty`).
- [x] 2. `placeResumedMaking` removed; a `making` mark reads on without a fill (`src/editor/photoRootSession.ts`; unit `a making mark of an earlier version reads on as a plain read`).
- [x] 3. The sample's fill moves to `src/polka/sample/placeMadeBook.ts` with its order tests (`placeMadeBook.test.ts`).
- [x] 4. e2e `polka-new-book-starts-empty.spec.ts`: 40 photos read, none placed, Undo off; a photo placed during the read and a reload; an old `making` mark — the first two fail on `origin/main`.
- [x] 5. Made-book e2e fill through the tray's button (`e2e/fixtures/madeBook.ts` `fillMadeBook`); folder-making specs rewritten to the empty book (`polka-book-making`, `polka-making-left`, `polka-thumbs-fling`).

## Manual test scenarios

1. A folder of 40 photos at 1280 and 390 px, light and dark: the editor stands on the empty book at once, the tray's reading line counts, no making sheet, no `Skip`, no toast; nothing jumps when the read ends.
2. A folder of one photo: the book opens empty, the tray holds the photo; `Fill empty frames` places it.
3. A reload in the middle of the read: the book opens again, the read goes on, the pages stay as left.
4. A second book opened during the read: it opens as itself; the new book, opened again, reads on and stays empty.
5. The sample trip: its making plays and the book is laid out.
