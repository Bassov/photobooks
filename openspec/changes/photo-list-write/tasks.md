## Implementation

- [x] 1. Writer: `smallBookJson`, `photoListFile`, `writeSplitBook` (list first, book second) — `src/project/photoListWrite.test.ts`, `src/project/fsa/bookSaveAtomic.test.ts`.
- [x] 2. FSA adapter: the per-book list record (load with `listed`, finished writes; dropped at load start, before each save's write and on delete); `saveBook` / `createBook` return the given book — `src/project/photoListWrite.test.ts` "when the list is written", `src/project/fsa/bookSaveAtomic.test.ts`.
- [x] 3. Memory adapter returns the given book — `src/project/memory.test.ts` (contract suite), commit 977d01db.
- [x] 4. PBT: split and join give the same book after random edits; old libraries split at the first save, never on open — `src/project/photoListWrite.test.ts`.
- [x] 5. `serialize.bench.ts` at 8,333 photos before / after — `src/project/serialize.bench.ts`, commit 977d01db.
- [x] 6. e2e helpers read both files: `e2e/polka-old-library.spec.ts`, `e2e/polka-interrupted-import-dates.spec.ts`.
- [x] 7. Docs: `docs/future-architecture.md`, `.claude/rules/data-model.md`, `library-storage` spec — commit 977d01db.

## Manual test scenarios

1. A folder of 400 photos, three placed and one cropped, a reload (Playwright walk, Chromium, OPFS library): placing wrote `book.json` 2,563 B and `photos.json` 109,468 B (400 rows); the crop wrote `book.json` 2,565 B and left `photos.json` with the same `lastModified`; after the reload pages, crops, cover and the 400-photo tray were the same. Screenshot `walk-reload.png`.
2. `photos.json` deleted, a reload: pages, cover and crops equal to before; the table line "The photo list could not be read. Photos on your pages are safe."; the tray refilled from the folder to 400 and the next save wrote `photos.json` with 400 rows. Screenshot `walk-lost.png`.
