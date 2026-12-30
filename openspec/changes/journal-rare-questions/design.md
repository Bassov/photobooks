## Decisions

1. Folder names in use: each page takes a shared Web Lock `photobooks:journal-folder:<id>` on every folder name it uses, held for the page's life and requested inside the naming lock (`FOLDERS_LOCK`); a prune (book removed, under the same naming lock) keeps every name held or pending in `navigator.locks.query()`. Without Web Locks nothing is held and the prune works as before; a query that throws drops no name. Rejected: pruning only the removed book's folder (a second tab on that same folder would still lose it).
2. File facts: `FILE_FACTS` grows by what only a read writes (`orientation capturedAt colorSpace iccProfileName mime meta`); an applied record takes the current book's file facts (`withFileFacts`). The apply rule (`followsFrom` + unchanged used part) stays.
3. An `aside:` whose `found:` copy is already listed is not asked about; when both hold the same value the leftover is deleted (its copy committed), else it waits.
4. Broken book text (no newer schema): `damaged`; told once, when set aside.
5. A held leave record whose used part is the disk's goes with no question.

## Touch-set & Test Plan

| File                                              | Why                                                        |
| ------------------------------------------------- | ---------------------------------------------------------- |
| `src/editor/session/editJournal.ts`               | facts, `withFileFacts`, `ofNewerSchema`, `aside:` leftover |
| `src/editor/session/journalRecovery.ts`           | held-disk drop, apply with facts, damaged broken text      |
| `src/editor/session/journalFolder.ts`             | folder-in-use lock, prune keeps held                       |
| `src/editor/projectSession.ts`                    | journal hunk: pass `holdFolderInUse`                       |
| `src/editor/session/journalRareQuestions.test.ts` | one test per case                                          |
| `src/editor/session/journalRecovery.test.ts`      | two fixtures: "cannot read" becomes a newer schema         |
| `e2e/polka-edit-journal.spec.ts`                  | two tabs, remove a book, crash, edit back                  |
| `openspec/specs/session-state/spec.md`            | delta                                                      |

- Tests: unit per case (fails on 6a474cd); e2e two-tab remove + crash.
