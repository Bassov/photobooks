## Implementation

- [x] 1. Leak test on present main: `src/site/export/buildSiteTree.shownPhotos.test.ts` lists the names, paths and `removedPhotos` in `book.json` / `index.html` (5 of 6 red with `origin/main`'s `buildSiteTree.ts`, commit 810690ae).
- [x] 2. `siteBook` keeps only shown photos (cover, endpapers when on, resolved spread frames incl. masters and overrides) under `photo-<n>` ids, drops `removedPhotos`; `images` keyed the same (`src/site/export/buildSiteTree.ts`, tested by `src/site/export/buildSiteTree.pages.test.ts`, commit 810690ae).
- [x] 3. Same pages before and after for a book with masters, overrides, cover photo and endpapers; republish keeps paths, ids and sources (`src/site/export/buildSiteTree.shownPhotos.test.ts`, commit 810690ae).

## Manual test scenarios

1. Save the website of the test library `portraits` (60 folder photos, 8 placed, one unplaced removed) and open the served book page (`e2e/polka-site-shown-photos.spec.ts`, commit fa8ea72d). Seen: with `origin/main`'s `buildSiteTree.ts` 240 disk names (ids, file names, the root) in `book.json` / `index.html`; on the branch none. Title, 1–2 … 7–8, End: the same paint hash per page and the same 8 picture files before and after; no failed request.
