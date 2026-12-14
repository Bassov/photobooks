## Decisions

1. The making runs in `createAndImport`, so `makeBookFromFolder` and the `makeBookFromFiles` seam (the sample trip's
   path) both fill. The old editor's `importFolderIntoBook` / `changePhotoFolder` do not.
2. Phases: `reading` from the book's creation (read/total from the import's `onImportProgress`, caller hooks still
   called); `sorting` awaits `awaitPendingHashes()` (the head pass lands `capturedAt`) and
   `awaitPendingGalleryFlush`, then `read = total`; `placing` publishes the ordered ids; `done` after the fill.
   An import throw clears the store and rethrows.
3. Order: one comparator over the gallery: `capturedAt` only (no mtime fallback), undated last, ties and undated by
   `compareFileNames` (new export over the filmstrip's private numeric, base-sensitivity collator).
4. Fill: `fillBook(book, ids, getSavedTemplates(), pageCountRange(bookPrintProfile(book)).max)` through
   `applyBookOpWithoutHistory`, which publishes and clears history (a fresh book has none).
5. `skipMaking()` sets `skipped`; the import is never aborted. Store: module state + listeners
   (`useSyncExternalStore` shape); P17b reads it, so until then exports used only by tests carry `@public`.

## Touch-set & Test Plan

- Files:

| Path                                        | Why                          |
| ------------------------------------------- | ---------------------------- |
| `src/editor/session/bookFromFolder.ts`      | order + fill + phases        |
| `src/editor/session/bookFromFolder.test.ts` | order cases, history, phases |
| `src/editor/session/makingStore.ts`         | new store                    |
| `src/editor/session/makingStore.test.ts`    | store transitions, skip      |
| `src/editor/bookStore.ts`                   | `applyBookOpWithoutHistory`  |
| `src/editor/bookStore.history.test.ts`      | its history contract         |
| `src/editor/galleryView.ts`                 | `compareFileNames` export    |
| `docs/roadmap/P5/polka-making-core.md`      | item scope                   |

- Reuse: `fillBook`, the filmstrip collator, `parseCapturedAtMs`, `awaitPendingHashes`, `awaitPendingGalleryFlush`.
- Tests: unit only (dated, undated, mixed, canUndo false, phase sequence, skip keeps reading). No e2e (P17b).
