# rd-demo-finish

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-finish
Status: done

## Scope

Redesign program stage `rd-demo`, item X9 (after X6 `rd-demo-book`): Finish's joins of the walk on `#/demo` of the
new kit, kit only, new tree `uikit/next/` only. Design: Designer spec `rd-demo` 4.4, 4.5 (joins `finish(open)`,
`keepFinish(patch)`, `show(to)`, `toSettings(section, back)` from Finish's cards, `say` `folder`, `pdf`), 6 X4–X11,
7 X9. Owner decisions D8 (no interface size), D9, D10.7, D10.11. Not here: the gathering (X12), Settings' back and
kept values (X10), `Open site` and the site (X11), the cover (X7), Design and Masters (X8).

- [x] `demo/joins.ts`: `finish(open)`, `keepFinish(patch)` (`session.finish`), `show(to)` (the sheet closed;
      `spread:<page>` that spread in Arrange, other places the whole book); `demo/book.ts` `checkOf(open)`: the check
      rows from the session (`emptyFrames(open)` gives `N empty frame(s) on page P`, gone at 0)
- [x] `BookPart`: the whole book and a spread in Arrange stand under the Finish sheet (rd-book's frame from
      `session.open`, not `FrameDemo`); the TopBar's Finish opens it, close returns to the same place; the rows,
      lede and facts (`factsOf(open)`) follow the session; `ROWS_13` only outside the demo
- [x] Finish's demo in the walk (props and callbacks only, nothing changes outside the demo): Options, PDF and the
      uploads kept through `keepFinish`; `Show` is `show(to)`; `Connect hosting` / `Open Hosting settings` close the
      sheet and `toSettings("Hosting", "book")`; notes `folder` (`Choose folder…`) and `pdf` (`Open PDF` / `Open
pages` / `Open cover`)
- **Browser check:** `/uikit/next/#/demo?scenario=Whole%20book` press the bar's `Finish`: the sheet over the
  session's whole book, a row `1 empty frame on page 8`; its `Show` opens pages 7–8 in Arrange; fill the empty
  frame from the tray, `Finish`: the row is gone.
- **Done when:** new `e2e/kit-next-demo-finish.spec.ts` green: one test per join walked by the product's own
  controls (`finish` by the bar's Finish and close, `show` of a spread, `keepFinish` of Options and the folder back
  after leaving and returning, `toSettings` from `Connect hosting`, notes `folder` and `pdf`), "stays one" (the
  empty frame on page 8 filled in Arrange → Finish's row gone; a title change in the top bar → Finish's lede and
  facts), one paint check (`elementFromPoint` and a clipped screenshot) that the sheet sits over the real book; no console error on any
  walked place. `e2e/kit-next-finish-*`, `e2e/kit-next-book-*`, `e2e/kit-next-demo-*` stay green.
