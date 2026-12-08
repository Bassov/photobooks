# review-f2-photo-ids

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f2-photo-ids
Status: done

## Scope

Outside code review, finding 2 (verifier's narrowing): `mintAssetId` in `src/editor/bookStore.ts` counts from a module `assetSeq` that `resetBookStore` sets back to 0 on every book open. After a reload, the rescan of a bound folder mints the first new path (for example a second camera card's `cardB/IMG_0001.JPG`) as `asset-1-IMG_0001.JPG`, which the book already holds for `cardA/IMG_0001.JPG`. The gallery flush merges the new record over the old one, so a placed frame silently shows the other photo and autosave keeps it.

- [x] `resetBookStore` seeds the counter from the highest `asset-<n>-` id the loaded book holds (assets, gallery, frames) and never lowers it within a page session, so every caller of `mintAssetId` (folder rescan via `enqueueScannedGalleryList`, file import via `importPhotos`) gets a fresh id
- [x] e2e: bind a folder, place a photo, open another book and reopen this one (a fresh load, as after a reload), add a file whose name shares the first 48 characters, rescan: the new photo gets a fresh id and the placed frame still shows its own photo (fails on main)
- [x] Unit test on the allocator: after loading a book whose records reach id N, the next minted id is > N
- **Browser check:** reopen a book whose folder gained `cardB/IMG_0001.JPG`; the page that showed `cardA/IMG_0001` still shows it, both photos are in the filmstrip
- **Done when:** the e2e and unit tests above pass; the PR body lists every `mintAssetId` caller as fixed
- **Hard nos:** no edits to `src/editor/projectSession.ts`, publish or cfRelay files, `uikit/**`; no id format change (`spreadPreviewKeys.ts` parses `asset-<n>-<safe>`)
