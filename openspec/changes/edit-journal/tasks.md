## Implementation

- [ ] 1. `bookDiskState` on both adapters (hash of the `book.json` text read or written)
- [ ] 2. Journal database and record, pump, `localStorage` fallback (`editJournal.ts`, `idb.ts`, `leaveCopy.ts`)
- [ ] 3. Session hooks: edit, save, leave, delete, duplicate, rename (`projectSession.ts`)
- [ ] 4. Recovery on open and the question (kit `Dialog`)
- [ ] 5. Autosave max wait during a folder read
- [ ] 6. e2e: kill after an edit (also mid-read), 20,000 photos, moved-on disk and both answers
- [ ] 7. Docs: `docs/future-architecture.md`, spec delta

## Manual test scenarios

1. A big folder, an edit during the read, the tab killed, the book opened again: the edit is there.
2. A book changed on disk meanwhile: the question; Keep as a copy and Discard.
