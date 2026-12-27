## Implementation

- [x] 1. `getGalleryScanMatcher` in `src/editor/bookStore.ts` (unit: `bookStore.galleryPathIndex.test.ts`).
- [x] 2. `enqueueScannedGalleryList` pairs by the matcher and moves a same-file asset to the new folder (unit: `enqueueScannedGalleryList.test.ts`).
- [x] 3. `importPhotos` list-first fallback by the matcher (unit: `importPhotos.identity.test.ts`).
- [x] 4. Rescan changed-path pass keeps to its folder (`photoRootSession.ts`, one line).
- [x] 5. e2e F3 (another p01.png: page, tray, PDF pixels, reload) and F4 (moved folder) in `e2e/polka-folder-change-keeps-pages.spec.ts`.

## Manual test scenarios

1. Book from `Trip` (6 photos) → Change photo folder… → `Other` with another `p01.png` → page, tray and saved PDF; then reload.
2. Book from `Trip` → files moved to `Moved/Trip` → Change photo folder… → `Moved/Trip` → page and PDF; then reload.
