# polka-book-from-folder-core

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-book-from-folder-core
Status: done

## Scope

`[prep]` P07a of `rd-prod-w1` (spec §8, §2, §10): the engine's side of "a book from a folder". No `src/polka/**`
or `uikit/**` file is touched; the old editor keeps importing exactly as today.

- [x] New `src/editor/session/bookFromFolder.ts` (no React):
  - `makeBookFromFolder(directory)` → `{ ok: true, book } | { ok: false, reason: 'no-photos', folder, files:
{ count, heic } | null } | { ok: false, code }`. The folder is scanned first (today's walk, subfolders
    included); no file the product imports → `no-photos` and nothing is written (no book, no folder binding, no
    IndexedDB row). Title = folder name trimmed, then `(2)`, `(3)`… (first free; trimmed, case-exact).
    `createBookInLibrary(title)` with A5 portrait 148 × 210 mm; then the folder is bound and imported.
  - The import path of `useChromeImport.tsx` (bind, scan, list-first, batches, persist) moves here unchanged in
    order and timing; the old hook calls it and keeps its `window.confirm`.
  - `checkForNewPhotos()`: on-demand rescan of the open book's folder (`startFolderRescan`), resolves with the
    number of photos added. `changePhotoFolder(directory)`: today's replace, no confirm inside.
- [x] Test seam: with test fixtures, `window.__photobooksProject.makeBookFromFiles(name, files)`.
- **Browser check:** none (no UI). The old import specs (`e2e/filmstrip*`, `e2e/photo-id-reopen-rescan*`) pass
  unedited.

## Done when

- `bookFromFolder.test.ts`: empty folder → `files: null` and nothing written; only `.txt` → `no-photos`; 3 HEIC of
  5 files → `{ count: 5, heic: 3 }`; two books from `Trip` → `Trip`, `Trip (2)`; default size A5 portrait;
  `checkForNewPhotos` returns the added count; `changePhotoFolder` never calls confirm.
- `pnpm typecheck`, `pnpm test`, `pnpm deps`, `pnpm knip` green; stryker-diff at the gate on the changed files.
