## Implementation

- [x] 1. `bookDiskState` on both adapters (hash of the `book.json` text read or written), and `beforeWrite` on `saveBook` — `src/project/diskState.test.ts`
- [x] 2. Journal database and record, pump, `localStorage` fallback (`editJournal.ts`, `idb.ts`, `leaveCopy.ts`) — `src/editor/session/editJournal.test.ts`, `src/project/session/idb.test.ts`
- [x] 3. Session hooks: edit, save, leave, delete, duplicate, rename (`projectSession.ts`) — `src/editor/session/editJournalSession.test.ts`
- [x] 4. Recovery on open and the question (kit `Dialog`); a `found:` record is never applied by itself, and a failed Keep keeps it — `src/editor/session/journalRecovery.test.ts`, `src/polka/editor/journal/JournalQuestion.test.tsx`
- [x] 5. Autosave max wait during a folder read — `src/editor/session/autosaveController.test.ts`
- [x] 6. Tests: kill after an edit (e2e, also mid-read of 1,000 photos), 20,000 photos with the full tray (unit), moved-on disk for each writer and both answers (unit; e2e for another computer), database full / blocked / gone (unit), under 5 ms per edit at 8,333 photos (unit) — `e2e/polka-edit-journal.spec.ts`, `src/editor/session/editJournalSession.test.ts`
- [x] 7. The leave-copy tests: the page-leave tests read the journal's `localStorage` record; the import-leave test asserts the store's patched asset (the record holds only the photos the pages use) — `src/editor/projectSession.test.ts`
- [x] 8. Docs: `docs/future-architecture.md`, spec delta — commit 4485aee2 and later (`openspec/specs/editor-shell/spec.md`)

## Manual test scenarios

1. A big folder, an edit during the read, the tab killed, the book opened again: the edit is there.
2. A book changed on disk meanwhile: the question; Keep as a copy and Discard.
