# rd-demo-site

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-site
Status: done

## Scope

Redesign program stage `rd-demo`, item X11 (after X9, P4): the site's joins of the walk on `#/demo` of the new
kit, kit only, new tree `uikit/next/` only. Design: Designer spec `rd-demo` 2 (`book.ts`), 4.5 (joins `openBook`,
`toSite`, `toStartFromSite`; the "stays one" lines of the title, the cover and the site), 5 Site, 6 X4–X11, 7 X11;
spec `rd-demo-1` 4.6 and 7 X11 win where they differ. Owner decisions D8 (no interface size), D9, D10.10/D10.11.
Not here: the Design-edit part of rd-demo-1 4.6's walk (Hairline, the 4° turn, the Body frame drawn in Design),
which needs X8 `rd-demo-design`.

- [x] `demo/book.ts`: `bookOfSeries(tile)` (each of the nine Start tiles its own book: title, size, cover, the
      spreads the shelf plans from its own photographs; the Oahu tile the sample book) and `siteBookOf(open)` (the
      site's book from the session: title, size, cover colour, pages, every spread `siteSpreadOf(paperOf(…))`),
      `siteBooksOf` (the open book first and in the hand, then the library last edited first)
- [x] `demo/joins.ts`: `openBook(slug)` through `bookOfSeries`; `toSite()` (screen `site`, `from: "finish"`, the
      open book published) from Finish's `Open site`; `toStartFromSite()` (Start as the session has it, note
      `make`)
- [x] `SitePart` draws the session's books; `SiteProps.books` also takes a list of books and `onMake` takes
      `Make your own` (nothing changes at rest or outside the demo)
- **Browser check:** `/uikit/next/#/demo?scenario=Finish`: `Publish`, `Open site`: the site with `Oahu, February
2026` in the hand, the line `site` with `Back to Polka`; `Make your own`: Books, note `make`; `Ruby`'s tile: a
  14-page book of Ruby's photographs.
- **Done when:** new `e2e/kit-next-demo-site.spec.ts` green, walked by the product's own controls: Finish ›
  Publish › `Open site` → the site (`data-place` `Published site`), `Back to Polka` → the book with the sheet
  open, and back; `Make your own` → Books with note `make`; two tiles each open their own book (title, spread
  count, photographs); rename and cover colour → the site's book; the site's pages 7–8 have no empty slot and
  draw the paper's items and Title (painted). Unit tests in `demo/book.test.ts` (all nine tiles) and
  `demo/joins.test.ts`. `e2e/kit-next-shelf-*`, `kit-next-demo-*`, `kit-next-start-*` pass unchanged; no console
  error.
