# rd-demo-book

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-book
Status: done

## Scope

Redesign program stage `rd-demo`, item X6 (after X5 `rd-demo-start`, rd-demo-1 P3): the book's joins of the walk on
`#/demo` of the new kit, kit only, new tree `uikit/next/` only. Design: Designer spec `rd-demo` 4.4, 4.5 (joins
`made`, `at`, `keepBook` of spreads, title and pages, `toBooks`), 6/7 X6, and `rd-demo-1` 7 X6 (the whole book,
Arrange and Preview draw `paperOf(open, i)` of the session). Owner decisions D8 (no interface size), D9, D10.7,
D10.11. Not here: the cover, endpapers, Book settings, size and shop (X7), Design and Masters (X8), Finish (X9), the
site's book and Preview's book in the hand (X11, rd-demo-1 P4 `siteSpreadOf`).

- [x] `demo/joins.ts`: `at(next)` and `keepBook(patch)` (the open book and its tile's title and pages)
- [x] `BookPart`: a new book's making (rd-book's `makingDemo`; `made()` at its end, at once with `still=1`), then
      rd-book's frame from `session.open` on the whole book and a spread in Arrange; the places whose joins are not
      made yet (Design, Masters, Cover, Finish) get no walk
- [x] rd-book's frame in the walk (props and callbacks only, nothing changes outside the demo): `at` follows the
      whole book and the spread on the table, `keepBook` every change of spreads, pages and title (the bar's
      `onTitle`), the whole book's `‹ Books` is `toBooks()`; the bar's Preview opens on the session's book as it
      prints, the spread the frame stands on (`printed(paperOf(open, i))`)
- **Browser check:** `/uikit/next/#/demo` press `Try the sample trip`, `Skip`; open pages 13–14 (the select reads
  `Spread`), `Whole book`; rename the book in the bar, `‹ Books`: the tile first under the new title; open it,
  Shuffle pages 7–8, `Preview`: the same layout.
- **Done when:** new `e2e/kit-next-demo-book.spec.ts` green: `made` by Skip and at once with `still=1`, `at` (a
  spread opened, Back), `toBooks`, `keepBook` of a title (the tile and the book opened again agree), of pages (a
  spread added: the tile's pages), of a spread (a shuffled layout is the whole book's cell and Preview's paper,
  Preview's paint by `elementFromPoint`), the walk Books → book → `‹ Books` without `still=1` keeping the new title;
  no console error on any walked place. `e2e/kit-next-book-*`, `e2e/kit-next-paper*`, `e2e/kit-next-demo-*` stay
  green.
