## Decisions

1. One record per book in IndexedDB `photobooks-journal` (own database, so `photobooks-session` keeps version 5 for a rollback), key `<libraryId>/<bookId>`: the small `book.json` text of the newest edit, the `base` disk state it follows from and `at`.
2. `base` is a hash + length of the exact `book.json` text the adapter last read or wrote (`LibraryStorage.bookDiskState`), not an mtime: any other writer changes it; a byte-equal copy is the same state.
3. One pump writes records one at a time with the book of its turn (edits coalesce); the edit never awaits it. A finished disk save rebases or deletes the record in the same queue.
4. On open: a record with `base` equal to the opened file and no edit since is applied and saved; one with the same content is dropped; else the disk wins, the record moves to `found:<key>` and the kit `Dialog` asks: Keep as a copy (`createBook`, new id) or Discard.
5. Close: `localStorage` gets the same small record only when IDB has not confirmed the current edit. An older build's full leave copy is still taken once.
6. Autosave waits at most 3 s from an edit's first pending moment (folder-read portions no longer put it off).

## Touch-set & Test Plan

| File                                                                                                                                            | Why                                                                                         |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `src/editor/session/editJournal.ts`                                                                                                             | record, pump, recovery decision                                                             |
| `src/editor/session/editJournal.test.ts`                                                                                                        | unit: order, coalescing, failures, decisions, 8,333-photo cost                              |
| `src/editor/session/journalQuestion.ts`                                                                                                         | the question's store                                                                        |
| `src/polka/editor/journal/JournalQuestion.tsx` (+ test)                                                                                         | kit `Dialog` host                                                                           |
| `src/polka/editor/EditorScreen.tsx`                                                                                                             | mounts the question                                                                         |
| `src/editor/session/leaveCopy.ts` (+ test)                                                                                                      | `localStorage` fallback record                                                              |
| `src/editor/session/autosaveController.ts` (+ test)                                                                                             | max wait                                                                                    |
| `src/project/session/idb.ts` (+ test)                                                                                                           | journal database                                                                            |
| `src/project/types.ts`, `src/project/memory.ts`, `src/project/fsa/fsaLibraryStorage.ts`, `src/project/fsa/layout.ts`, `src/project/bookText.ts` | `bookDiskState`                                                                             |
| `src/editor/projectSession.ts` (+ test)                                                                                                         | hooks: edit, save, open, leave, duplicate, rename, delete                                   |
| `e2e/polka-edit-journal.spec.ts`                                                                                                                | kill after edit (also mid-read of 1,000 photos), 20,000 photos, moved-on disk, the question |
| `docs/future-architecture.md`, `openspec/specs/editor-shell/spec.md`                                                                            | docs                                                                                        |

- Reuse: `smallBookJson`, `joinPhotoList`, `parseBook`, `freeCopyTitle`, `createStoreIdb`, kit `Dialog`.
- Tests: unit per case (another computer, cloud copy, another tab, another browser, DB full/blocked/gone); e2e kill via CDP `Page.crash`.
