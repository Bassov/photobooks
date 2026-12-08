# rd-demo-cover

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-cover
Status: done

## Scope

Redesign program stage `rd-demo`, item X7 (after X6 `rd-demo-book`): the cover's joins of the walk on `#/demo` of
the new kit, kit only, new tree `uikit/next/` only. Design: Designer spec `rd-demo` 4.5 (joins `at` from CoverDemo
`toBook`, `toSpread`, `toEndpaper`, `setScreen`; `keepBook` of the cover), 6 X4–X11, 7 X7. Owner decisions D8 (no
interface size), D9, D10.7, D10.11. Not here: Design and Masters (X8), Finish and its `BookSide` (X9), Settings (X10),
the site (X11).

- [x] `demo/joinsCover.ts`: the session's book as the Cover and Endpaper screens show it (title, size, pages, shop),
      its whole book for Back, and `atOf(screen)` (where rd-cover's demo stands as the session's `at`)
- [x] `CoverDemo` in the walk (props and callbacks only, nothing changes outside the demo): starts from
      `session.open` (cover, title, size, pages, shop), calls `at` on every move between the whole book, a spread,
      the Cover and an Endpaper screen, `keepBook({ cover })` on every change of the cover; Back is the session's
      whole book
- [x] `BookPart`: the whole book, a spread in Arrange, the Cover and the Endpaper screens mount through `CoverDemo`,
      so the Cover and Endpaper cells open their screens and draw the session's cover
- **Browser check:** `/uikit/next/#/demo?scenario=Cover` pick the blue colour, `Whole book`: the Cover and Back cover
  cells are blue and the select reads `Whole book`; `‹ Books`, open the Oahu tile: still blue; the Cover cell, Next,
  Next: the select reads `Cover`, then `Spread`.
- **Done when:** new `e2e/kit-next-demo-cover.spec.ts` green: `at` from the Cover cell and back, Cover → front
  endpaper → pages 1–2 → Back, the back Endpaper cell and back; the Cover's bar from the session (a title renamed, a
  spread added); `keepBook` of the cover (the Cover cell, the Back cover cell's paint, the book opened again from
  Books); no console error on any walked place. `e2e/kit-next-cover-*`, `e2e/kit-next-demo-*` stay green.
