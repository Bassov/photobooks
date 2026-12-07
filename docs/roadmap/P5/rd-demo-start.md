# rd-demo-start

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-start
Status: done

## Scope

Redesign program stage `rd-demo`, item X5 (after X3 `rd-demo-page`): Start's joins of the walk on `#/demo` of the
new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-demo` 4.3 (the walk), 4.4 (the notes)
and 4.5 (what stays one), the Designer spec `rd-demo` 4.5 and 6/7 X5; `rd-demo-1` adds nothing about Start. Owner
decisions D8 (no interface size), D9, D10.5, D10.11. Not here: the window's own overlays and sizes (X4), the making,
`made()` and the book's `‹ Books` caller of `toBooks()` (X6, `book/demo/BookDemo.tsx`), Settings' back (X10), each
tile its own book (X11 `bookOfSeries`).

- [x] `demo/joins.ts`: `libraryChosen` / `libraryForgotten`, `makeBook(from)` (`(2)` for a second book of the
      folder, `kept: false` with no library), `openBook(slug)`, `keepBooks(books)`, `toBooks()` (the tile first,
      `edited just now`; a book not kept leaves), `made()`, `toSettings(section, back)`, `walkOf(session)`;
      `Product` gives the walk to the parts in the window
- [x] Start's callers through `useWalk()` (props and callbacks only, no visual change): FirstRunStart's
      `Choose the library folder…`, `Change`, `Choose a photo folder…`, `Try the sample trip`, the drop,
      `Allow access…` (note `allow`); BooksDemo's tiles, `New book…`, the drop, rename / duplicate / remove; the
      bar's `…` › `Settings`. With no walk (every feature page) each does what it did
- [x] `StartPart` draws Start from the session's library and books (`BooksStart`, `BooksState.books`)
- **Browser check:** `/uikit/next/#/demo` press `Choose the library folder…` (the strip says `library`), `Change`,
  again, `Choose a photo folder…` (the book, `photos`); pick `Books`, rename a tile and open it; `…` › `Settings`.
- **Done when:** new `e2e/kit-next-demo-start.spec.ts` green: each join walked by the product's controls
  (`libraryChosen`, `libraryForgotten`, `makeBook` from a folder, a drop, the sample trip and `New book…`,
  `openBook`, `keepBooks` by rename, duplicate and remove, `toSettings`), the notes `library`, `photos`, `drop`; a
  rename in Books is the title the book opens under; no console error on any walked place. `toBooks` and `allow`
  have no control the walk reaches in this item (the book's `‹ Books` is X6's; `Allow access…` is not reached from
  the sample state, spec 4.5): unit tests in `demo/joins.test.ts`. `e2e/kit-next-start-*.spec.ts` and
  `e2e/kit-next-demo-*.spec.ts` stay green.
