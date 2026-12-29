## Implementation

- [ ] 1. `src/project/photoList.ts`: tolerant row-by-row check of `photos.json`, the join (list order, then book-only tray photos; `book.json` wins; removed photos left out unless used), and a split for tests.
- [ ] 2. `layout.ts` reads `photos.json` as read / gone / unread; the load request carries it to the worker; `loadBook` rethrows a failed read when the book has `photoList`.
- [ ] 3. Fixture `e2e/fixtures/old-libraries/v11-photo-list` and tests: full tray, missing, broken, one bad row, older list, failed read, removed photos, saved whole without the field; the four old fixtures split and join back equal.
- [ ] 4. `library-storage` spec: the read side of `photos.json`.

## Manual test scenarios

N/A: no interface change. The fixture is opened in unit tests through the FSA adapter.
