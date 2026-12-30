## Implementation

- [x] 1. Writer: `smallBookJson`, `photoListFile`, `writeSplitBook` (list first, book second) — `src/project/photoListWrite.test.ts`, `src/project/fsa/bookSaveAtomic.test.ts`.
- [x] 2. FSA adapter: the per-book list record (load with `listed`, finished writes; cleared on load start and delete); `saveBook` / `createBook` return the given book — `photoListWrite.test.ts` "when the list is written".
- [x] 3. Memory adapter returns the given book — contract suite.
- [x] 4. PBT: split and join give the same book after random edits; old libraries split at the first save, never on open — `photoListWrite.test.ts`.
- [x] 5. `serialize.bench.ts` at 8,333 photos before / after.
- [x] 6. e2e helpers read both files: `e2e/polka-old-library.spec.ts`, `e2e/polka-interrupted-import-dates.spec.ts`.
- [x] 7. Docs: `docs/future-architecture.md`, `.claude/rules/data-model.md`, `library-storage` spec delta.

## Manual test scenarios

1. A big folder, an edit, a reload: pages, crops and the full tray are back; `book.json` small, `photos.json` beside it.
2. `photos.json` deleted, a reload: pages, cover and crops whole; the lost-list line; the tray refills from the folder.
