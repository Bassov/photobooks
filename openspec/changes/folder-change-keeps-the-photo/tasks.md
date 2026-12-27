## Implementation

- [x] 1. `getGalleryScanMatcher` in `src/editor/bookStore.ts` (unit: `bookStore.galleryPathIndex.test.ts`).
- [x] 2. `enqueueScannedGalleryList` pairs by the matcher and moves a same-file asset to the new folder (unit: `enqueueScannedGalleryList.test.ts`).
- [x] 3. `importPhotos` list-first fallback by the matcher (unit: `importPhotos.identity.test.ts`).
- [x] 4. Rescan changed-path pass keeps to its folder (`photoRootSession.ts`, one line; unit: `folderRescan.test.ts`, fails without the line).
- [x] 5. e2e F3 (another p01.png: page, tray, PDF pixels, reload) and F4 (moved folder) in `e2e/polka-folder-change-keeps-pages.spec.ts`.

## Manual test scenarios

1. Book from `Trip` (6 photos) → Change photo folder… → `Other` with another `p01.png` → page, tray and saved PDF; then reload. Seen (F3 walk, screenshot `walk-…png`, PDF pages via `pdf:pages`): page 1 red p01 (the first one), tray holds the green p01 as its own tile (6 of 8 placed), PDF page 1 red; after reload the tray says "6 missing", PDF page 1 an empty frame, no green anywhere.
2. Book from `Trip` → files moved to `Moved/Trip` → Change photo folder… → `Moved/Trip` → page and PDF; then reload. Seen (F4): every frame keeps its photo, 6 tiles, PDF paints p01; after reload no "missing", PDF paints p01.
