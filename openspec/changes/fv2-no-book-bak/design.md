## Decisions

1. `writeBookJson(root, book)` drops its `options: { rotateBak }` parameter: with no backup there is nothing left to choose, so create and save share one write (create book dir if needed, write `book.json`).
2. `BOOK_JSON_BAK` is removed: only the two test files imported it; tests use the literal `'book.json.bak'` to assert absence.
3. Existing `.bak` files are not touched: `deleteBook` already removes the whole book directory, other paths never list or read it.
4. Security: File System Access handle use is unchanged; the write set shrinks to a subset of the old one, so there is no new permission or path.

## Touch-set & Test Plan

| Path                                     | Why                                                                 |
| ---------------------------------------- | ------------------------------------------------------------------- |
| `src/project/fsa/layout.ts`              | remove rotation, constant, option                                   |
| `src/project/fsa/fsaLibraryStorage.ts`   | callers drop `{ rotateBak }`                                        |
| `src/project/fsa/layout.test.ts`         | overwrite test asserts no `.bak`                                    |
| `src/project/fsaLibraryStorage.test.ts`  | regression test: save of an existing book writes no `book.json.bak` |
| `openspec/specs/library-storage/spec.md` | via delta: requirement wording + scenario                           |
| `docs/future-architecture.md`            | layout tree + writes note                                           |

- Reuse: `createMemoryDirectory` / `readMemoryFileText` fakes.
- Tests: unit only (written first, seen red on the old code); no e2e reads `.bak`.
