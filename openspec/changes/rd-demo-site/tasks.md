## Implementation

- [x] 1. `demo/book.ts`: `bookOfSeries`, `siteBookOf`, `siteBooksOf` (`demo/book.test.ts`: nine tiles, site book)
- [x] 2. `demo/joins.ts`: `openBook` via `bookOfSeries`, `toSite`, `toStartFromSite` (`demo/joins.test.ts`)
- [x] 3. `SiteMount` `books` list + `onMake`; `SitePart` from the session; Finish's `Open site` → `toSite`
- [x] 4. `e2e/kit-next-demo-site.spec.ts`: toSite + Back to Polka; Make your own + two tiles; stays one + pages 7–8

## Manual test scenarios

1. `#/demo?scenario=Finish`: Publish, Open site → the site, Oahu in the hand; Back to Polka → the sheet open.
2. `#/demo?scenario=Published site`: Make your own → Books, note `make`; open Ruby → its own 14 pages.

- OK 1–2: walked by `e2e/kit-next-demo-site.spec.ts` (3/3, console errors 0); `pnpm agent manual-qa` drives the
  product editor-shell, not the kit (kit-only PR: kit `uikit:qa:quick` 63/0 instead).
