## Implementation

- [ ] 1. `patchAssetRecord` during an import keeps live-asset patches in a waiting map, applied once per frame as one new `assets` object (also folded into a gallery flush's copy).
- [ ] 2. Readers (`getAssetContentHash`, `getAssetCacheKey`, `getAssetTimeMs`, pixel size, display name, path index, scan matcher, new `getAssetRecord` for the head pass) see a waiting patch.
- [ ] 3. Book ops, Undo / Redo, the end of an import, `awaitPendingGalleryFlush` and a save apply what waits; `resetBookStore` and a removed import drop it.
- [ ] 4. Unit tests: 1,000 patches → one new `assets` object; read right after a patch; save in the middle; Undo; book switched with patches waiting.

## Manual test scenarios

1. A folder of 1,000 photos: names, dates and sort order in the tray during the read and after it.
