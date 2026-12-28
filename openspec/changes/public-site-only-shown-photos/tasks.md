## Implementation

- [x] 1. Leak test on present main: `src/site/export/buildSiteTree.shownPhotos.test.ts` lists the names, paths and `removedPhotos` in `book.json` / `index.html` (5 of 6 red with `origin/main`'s `buildSiteTree.ts`, commit 810690ae).
- [x] 2. `siteBook` keeps only shown photos (cover, endpapers when on, resolved spread frames incl. masters and overrides) under `photo-<n>` ids, drops `removedPhotos`; `images` keyed the same (`src/site/export/buildSiteTree.ts`).
- [x] 3. Same pages before and after for a book with masters, overrides, cover photo and endpapers; republish keeps paths, ids and sources (same test file).

## Manual test scenarios

1. Export a site from a book with placed, unplaced and removed photos on main and on the branch; open both: same pages and pictures; no file name in `book.json`.
