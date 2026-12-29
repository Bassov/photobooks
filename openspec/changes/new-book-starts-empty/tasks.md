## Implementation

- [x] 1. `createAndImport` makes no making, no sort and no fill: a plain `folder` read, its progress on the tray's reading line (`src/editor/session/bookFromFolder.ts`; test `src/editor/session/bookFromFolder.test.ts` `a new book starts empty`).
- [x] 2. `placeResumedMaking` removed; a `making` mark reads on without a fill (`src/editor/photoRootSession.ts`; test `src/editor/photoRootSession.test.ts` `a making mark of an earlier version reads on as a plain read`).
- [x] 3. The sample's fill moves to `src/polka/sample/placeMadeBook.ts` with its order tests (`placeMadeBook.test.ts`).
- [x] 4. e2e `polka-new-book-starts-empty.spec.ts`: 40 photos read, none placed, Undo off; a photo placed during the read and a reload; an old `making` mark — the first two fail on `origin/main`.
- [x] 5. Made-book e2e fill through the tray's button (`e2e/fixtures/madeBook.ts` `fillMadeBook`); folder-making specs rewritten to the empty book (`e2e/polka-book-making.spec.ts`, `e2e/polka-making-left.spec.ts`, `e2e/polka-thumbs-fling.spec.ts`).

## Manual test scenarios

1. A folder of 40 photos at 1280 and 390 px, light and dark: the editor stands on the empty book at once, the tray's reading line counts, no making sheet, no `Skip`, no toast; nothing jumps when the read ends.
2. A folder of one photo: the book opens empty, the tray holds the photo; `Fill empty frames` places it.
3. A reload in the middle of the read: the book opens again, the read goes on, the pages stay as left.
4. A second book opened during the read: it opens as itself; the new book, opened again, reads on and stays empty.
5. The sample trip: its making plays and the book is laid out.

Seen (Playwright e2e, 1440×900, light; a hand walk at 1280/390 and dark was not possible here: the `manual-qa` smoke stops at `editor-shell visible / observed missing` and a scratch browser script was denied):

1. OK: 40 photos: editor on the empty book, the tray's reading line seen, no `.pk-making`, no `Skip`, no toast; 0 placed, tray 40, Undo off, the left page paints no photo colour (`polka-new-book-starts-empty`, `polka-book-making`).
2. OK: `Fill empty frames` fills a freshly read book (`fillMadeBook` in eleven specs; 130 photos: fewer placed, all distinct, `N of 130`, Undo on).
3. OK: a photo placed during the read, reload: the read goes on; that photo is the only one placed.
4. OK: a second book opened during the read opens as itself and is filled by its own button; the first, opened again, reads on and stays empty (`polka-making-left`).
5. Not re-run here: the sample's making (`polka-sample-making`, unchanged; `placeMadeBook.test.ts` keeps its order and its one-step fill).
6. UI review: no component or kit change; the surfaces are the empty spread and the tray's existing reading line: no new state to cover.
