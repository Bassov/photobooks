## Implementation

- [x] 1. `bookDiskState` on both adapters (hash of the `book.json` text read or written), and `beforeWrite` on `saveBook`
- [x] 2. Journal database and record, pump, `localStorage` fallback (`editJournal.ts`, `idb.ts`, `leaveCopy.ts`)
- [x] 3. Session hooks: edit, save, leave, delete, duplicate, rename (`projectSession.ts`)
- [x] 4. Recovery on open and the question (kit `Dialog`); a `found:` record is never applied by itself, and a failed Keep keeps it
- [x] 5. Autosave max wait during a folder read
- [x] 6. Tests: kill after an edit (e2e, also mid-read of 1,000 photos), 20,000 photos with the full tray (unit), moved-on disk for each writer and both answers (unit; e2e for another computer), database full / blocked / gone (unit), under 5 ms per edit at 8,333 photos (unit)
- [x] 7. The leave-copy tests: the page-leave tests read the journal's `localStorage` record; the import-leave test asserts the store's patched asset (the record holds only the photos the pages use)
- [x] 8. Docs: `docs/future-architecture.md`, spec delta

## Manual test scenarios

1. A big folder, an edit during the read, the tab killed, the book opened again: the edit is there.
2. A book changed on disk meanwhile: the question; Keep as a copy and Discard.
