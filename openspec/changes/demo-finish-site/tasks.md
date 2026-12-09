## Implementation

- [x] 1. Demo PDF run 8 s in `#/demo` (`run.ts` `DEMO_PDF_MS`, `FinishDemo`) — e2e test 1.
- [x] 2. Strip notes at a run's end: `saved`, `published`, `written` (`say.ts`, `FinishDemo` `useEndNote`) — `say.test.ts`, e2e tests 1, 2–3.
- [x] 3. `toSite` clears a standing note (`joins.ts`) — `joins.test.ts` "Open site".
- [x] 4. e2e `kit-next-demo-fix-finish-site.spec.ts`: runs, site walks from Open site and the select, no-dead-control table.

## Manual test scenarios

1. `#/demo?scenario=Finish`: Save PDF → progress → `Open pages`, the strip says "The demo wrote no PDF…".
2. Publish → `Open site` → the shelf; `Open` → → turns to 1–2 → `Shelf` → `Back to Polka` → the sheet open.
3. Select "Published site" → the shelf → `Back to Polka` → Books.

- OK 1–3: walked headless at 1440×900 by `e2e/kit-next-demo-fix-finish-site.spec.ts` (7 passed), which covers each step; `pnpm agent manual-qa` cannot drive the kit's `#/demo`, so it was not run.
- OK every control of the sheet (at rest with Options open, and after the PDF is saved and the book published) and of the site (the shelf, and the reader) changes the page when pressed once, or is disabled (the table test).
- OK `pnpm uikit:build && pnpm uikit:qa:quick`: 63 passed, 0 console errors.
