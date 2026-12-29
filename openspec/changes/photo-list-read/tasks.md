## Implementation

- [x] 1. `src/project/photoList.ts`: tolerant row-by-row check of `photos.json` and the join (list order, then book-only tray photos; `book.json` wins; removed photos left out unless used). The split that builds the shape for tests is in `photoList.test-helpers.ts` (the writer ships it later). Tests: `src/project/photoList.test.ts`.
- [x] 2. `layout.ts` reads `photos.json` as read / gone / unread; the load request carries it to the worker; `loadBook` rethrows a failed read when the book has `photoList`. Tests: `photoList.test.ts` "reading photos.json", `bookLoadWorkerClient.test.ts` "posts the photo list".
- [x] 3. Fixture `e2e/fixtures/v11-photo-list` and tests: full tray, missing, broken, one bad row, older list, failed read, removed photos, saved whole without the field; the four old fixtures split and join back equal (`photoList.test.ts`), and open and save as before (`oldLibraries.test.ts`, `e2e/polka-old-library.spec.ts`).
- [x] 4. `library-storage` spec: the read side of `photos.json` (`openspec/specs/library-storage/spec.md`, asserted by `src/project/photoList.test.ts`).

## Manual test scenarios

N/A: no interface change. The fixture is opened through the FSA adapter in unit tests; `e2e/polka-old-library.spec.ts` passed locally on the real worker path.
