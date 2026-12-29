## Proposal

Task: photo-list-read — The app reads a book whose photo list lies in a file of its own (scope / Done when: `.cache/agent/task.md`; no UI).

### Scope out

- Writing `photos.json` (photo-list-write); the save path stays unchanged.
- No new `schemaVersion`.
- The book list (`listBooks`) keeps reading `book.json` only: a summary needs no tray.

### Delta / Risk

- `fsaLibraryStorage.loadBook` also reads `books/<id>/photos.json` (read / gone / unread) and the worker joins it before `parseBook`. A failed read fails the open only when `book.json` has `photoList`, so a short list is never saved over a good one.
- Security: one more file read from the library folder, parsed in the worker; each row is checked with the asset schema.
