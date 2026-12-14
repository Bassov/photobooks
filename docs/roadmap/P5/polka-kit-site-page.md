# polka-kit-site-page

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-site-page
Status: done

## Scope

`[prep]` KH2 of `rd-prod-w8` (spec §3 KH2 row and the Done lines under the table; §12 open points; lane
`kit-shelf`, KH0 → KH7). No pixel changes: if a seam changes a pixel, the seam is wrong, not the baseline. Only
`uikit/src/shelf/**` (+ import lines in `uikit/src/demo/Gather.tsx`, `uikit/src/demo/book.ts`,
`uikit/src/kit/CreditsPage.tsx` if a signature forces it). Off limits: `src/shelf/**`, `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `src/polka/**`, `src/editor/**`, `src/core/**`, `src/render/**`,
`uikit/src/{cover,start,settings,book,frame,finish}/**`.

- [x] `engine.ts`: `geom` takes the book and reads `book.page` (cm); `FORMATS` only makes a sample book's `page`;
      `format` stays the class the layouts are picked by.
- [x] `RenderOptions.face?: (book, view, side, res) => HTMLElement | null` (same in `SideOptions`): given,
      `renderSpread`, `renderPage`, `renderViewSide` put its element where they build the page's slots and draw no
      folio; `null` → the paper alone. `Face.dispose?()` is called where the module drops a face.
- [x] `Book.views?: number`: given, `viewsOf` counts by it while `spreads` is empty (a book not opened yet).
- [x] `book3d.ts` `upgrade` (the reader zoom's `zoomFiles`): a face is asked again at the larger `res` instead of its
      pictures being swapped.
- [x] `engine.test.ts`: a 200 × 250 mm page; the sums equal the old ones for the three formats; unit tests for
      `face` (given / null / dispose) and `views`. The PR body answers §12's open points (ajar pose / map / end card
      reading `spreads` before open; where faces are dropped).
- **Browser check:** none beyond the kit e2e below (no pixel change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- New unit tests for `face` (given / null / dispose), `views`, and the 200 × 250 mm geom pass.
- Kit e2e pass unedited: `kit-next-shelf-*`, `kit-next-demo-site`, `kit-next-demo-book-site`,
  `kit-next-r90-site-lost`, `kit-next-r91-site-late-error`, `kit-next-paper-site`.

## Done

- Every sample book's `page` is `FORMATS[format]`, so `geom(book)` moves no pixel (kit e2e list: 104 passed).
- §12: `Book3D` (ajar pose, end card) reads `viewsOf` and `pageCount` before open, `spreads.length` only for a
  spine with no `pageCount`; `map.ts` reads no spreads; `reader.ts` (counter, narrow sequence) and `reading.ts`'s
  `end` link read `spreads` once a book is opened. Faces are dropped at `Book3D` leaf re-render / unmount /
  destroy and at the reader's page-cache trim / clear, strip and grid rebuild and destroy.
- `Book3DOptions.face` and `ReaderOptions.face` pass the face through (KH4 / P46b give it).
