## Decisions

1. One pairing, `getGalleryScanMatcher` (`bookStore`), for list-first enqueue and the import that follows: a scanned file is an asset of the same path when the asset is in the same folder (an edit in place keeps its id), or, in another folder, has the same `byteSize` and `mtimeMs` (moved, copied with dates, relinked back). Else it is a new photo. No strict "same root" rule.
2. A same-file match from another folder patches the asset's `sourceRootId` to the new folder, so a reload reads it from there (the old path-only match did this by accident at every read).
3. Old rows with neither folder nor size/date still pair by path (nothing else to tell them by) and keep no folder: the rescan's unrooted pass owns them.
4. The rescan's changed-path pass (`photoRootSession`) takes only rows of its own folder (one line, off-lane file named in the PR).
5. `getGalleryRelativePathIndex` stays for `bookFromFolder`'s visible-first ordering: it only orders reads, never pairs a file to an id.

## Touch-set & Test Plan

| File                                            | Why                                                                        |
| ----------------------------------------------- | -------------------------------------------------------------------------- |
| `src/editor/bookStore.ts`                       | `getGalleryScanMatcher`                                                    |
| `src/editor/enqueueScannedGalleryList.ts`       | pair by the matcher; move a same-file asset to the new folder              |
| `src/editor/importPhotos.ts`                    | the import's fallback pairing by the matcher                               |
| `src/editor/photoRootSession.ts`                | one line: changed-path pass keeps to its folder                            |
| `src/editor/bookStore.galleryPathIndex.test.ts` | matcher cases                                                              |
| `src/editor/enqueueScannedGalleryList.test.ts`  | edited in place, other file, same file moved, rootless row                 |
| `src/editor/importPhotos.identity.test.ts`      | the new folder's file never goes to the old id; roots passed as callers do |
| `src/editor/photoRootSession.test.ts`           | one line: a clean store (an earlier test's Trip is another file)           |
| `e2e/polka-folder-change-keeps-pages.spec.ts`   | F3 other file (page, tray, PDF pixels, reload), F4 moved folder            |

- Reuse: `reuseIdentityKey`/`buildReuseIndex` stay first; `paintProbe.pixelsAt`, `printJob.polkaPrint`, `scripts/pdf-pages.mjs`.
- Tests: unit as above; e2e F3/F4.
