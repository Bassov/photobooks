## Implementation

- [x] 1. `design` on catalog entries from `designOf(book)` (O1): `buildSiteTree.test.ts` "O1: writes each cover design…".
- [x] 2. `SiteMeta.madeWith`: input, else worker origin, absent on `localhost` (O2): `buildSiteTree.test.ts` "O2: …" cases.
- [x] 3. Manifest plugin: chrome face files under `fonts/`, the three icons, no Site Inter Display entry (O3): `vite-site-viewer-manifest.test.mjs`; `e2e/static-export-viewer.spec.ts` on a real build.
- [x] 4. `buildSiteTree`: icons at the site root and `SitePageAssets.icons` links (O3): `buildSiteTree.test.ts` "O3: …"; PBT unedited (O4).

## Manual test scenarios

N/A: nothing is wired to a screen (P49b swaps the site).
