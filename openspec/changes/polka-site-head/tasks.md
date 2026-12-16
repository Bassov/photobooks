## Implementation

- [x] 1. Move the old React writer to `renderOldSitePage.tsx` (byte-identical snapshot), shared head in `pageHead.ts`;
      `buildSiteTree` and `sampleShell` keep it until P49b.
- [x] 2. `renderSitePage.tsx`: the string writer (head + icons, `pageMarkup` root, `<noscript>` no-script page, data).
- [x] 3. `src/shelf/site.css`: the no-script root's rule (+ its own layer for the wheel).
- [x] 4. `headSlot`: written markup gives way; the tab's title while a book is open.
- [x] 5. Unit tests (`renderSitePage.test.tsx`, `.node.test.ts`, `slots.test.ts`) and e2e `polka-site-noscript.spec.ts`.

## Manual test scenarios

1. Written site, scripts off, 1440 × 900 and 390 × 844: header, line, eight titles with ticks, footer as the kit's
   `No script` / `No script, phone`; a title opens its book's page, `Shelf` goes back; 100 books scroll by wheel.
