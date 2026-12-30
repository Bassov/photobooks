## Decisions

1. **Write order and atomicity.** `writeSplitBook` serialises both payloads first, then writes `photos.json` (when due) and `book.json`, each one `writeText` that commits on `close()`. A failed list write throws before `book.json` opens.
2. **"Same object" record per adapter instance.** A `Map<bookId, { gallery, assets }>` in `createFsaLibraryStorage`; set by `loadBook` only when the worker reply has `listed: true` (the parsed `book.json` has `photoList`; never the text sniff), and after a finished `saveBook` / `createBook`. Cleared at the start of each `loadBook` and by `deleteBook`. A whole (old) file, another instance or a leave copy has no record or other objects → the list is written.
3. **A lost list keeps the record.** A book opened with its list lost saves no shorter list until its tray changes (the rescan refill then writes the tray it has).
4. **`saveBook` / `createBook` return the given book** (both adapters), so the editor store keeps the objects the record names.
5. **Small file content** = `serializeBook` of the book with an empty tray (the photos it uses), the tray ids among them as `gallery`, and `photoList: { count }`. Tested against the independent whole-book split helper.

## Touch-set & Test Plan

| File                                                                                                                            | Why                                                                |
| ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `src/project/photoList.ts`                                                                                                      | `smallBookJson`, `photoListFile`                                   |
| `src/project/fsa/layout.ts`                                                                                                     | `writeSplitBook` (write order)                                     |
| `src/project/fsa/fsaLibraryStorage.ts`                                                                                          | list record, save/create/load/delete                               |
| `src/project/fsa/bookLoad.ts`                                                                                                   | reply flag `listed`                                                |
| `src/project/memory.ts`                                                                                                         | returns the given book                                             |
| `src/project/types.ts`                                                                                                          | API doc                                                            |
| `src/project/photoList.test-helpers.ts`                                                                                         | big tray fixture                                                   |
| `src/project/photoListWrite.test.ts`                                                                                            | page edit size, when the list is written, old libraries split, PBT |
| `src/project/photoList.test.ts`                                                                                                 | the save test of slice C now expects the small file                |
| `src/project/fsa/bookSaveAtomic.test.ts`                                                                                        | failed write of either file                                        |
| `src/project/serialize.bench.ts`                                                                                                | 8,333 photos before / after                                        |
| `e2e/polka-old-library.spec.ts`, `e2e/polka-interrupted-import-dates.spec.ts`                                                   | read the two files                                                 |
| `docs/future-architecture.md`, `.claude/rules/data-model.md`, `openspec/changes/photo-list-write/specs/library-storage/spec.md` | docs of section 6                                                  |

- Reuse: `serializeBook`, the reader's `checkPhotoList` / `joinPhotoList`, `splitPhotoList` helper as oracle.
- Tests: unit (size, ops order, failures), PBT (random edits, save/reopen through the adapter; writer equals the oracle split), e2e (old library, lost list).
