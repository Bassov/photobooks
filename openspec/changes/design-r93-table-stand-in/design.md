## Decisions

1. One kit-demo module, `uikit/src/frame/demo/viewTable.tsx`, maps a view to the stage that owns it: `BookOnTable`
   (`Flatplan` of the sample `BOOK`), `SpreadPlace` (`Table` with the camera off + `SpreadOnTable` at `FOCUS`, as
   `BookDemo` draws `pasteboard-workspace` / `Spread`), `DesignPlace` (`DesignTable` + `Table` with `DESIGN_INSETS`
   / `RULER_INSETS` + `DesignSurface` of `spreadAt(FOCUS)`, nothing selected), `CoverOnTable` (`CoverSet` of
   `COVER`, shop `GENERIC`, as `DesignCover` sets it). `viewTable(view, mode, opts)` picks one. All imports; no
   component of book/, cover/, design/ changes.
2. `FrameDemo` (and through it Finish's four pages, `BarScenario`, `WindowScenario`) and `TrayFrameDemo` draw
   `viewTable`; the bar under the spread and the status line pass through as `Table` props. A click on a whole-book
   spread opens the spread. Arrange's spread has no camera (as rd-book's); Design keeps it (zoom item, wheel, pan).
3. `editor-shell-filmstrip` / `On the cover` shows the cover (no spread bar) until Back.
4. The book demos' fallbacks (`BookDemo`, `FolderAccessDemo`, `TrayRemoveDemo`, `MakingDemo`) call `viewTable` with
   their own book; `STANDIN_INSETS` becomes `SPREAD_INSETS` (same values). `TableStandIn` and its CSS are deleted.

## Touch-set & Test Plan

- Files: `uikit/src/frame/demo/viewTable.tsx` (new), `uikit/src/frame/demo/FrameDemo.tsx`,
  `uikit/src/frame/Tray/TrayFrameDemo.tsx`, `uikit/src/frame/scenarios/editor-shell-filmstrip/11-on-the-cover.tsx`,
  `uikit/src/frame/TableStandIn/TableStandIn.tsx` (deleted), `uikit/src/frame/TableStandIn/TableStandIn.css`
  (deleted), `uikit/src/book/demo/BookDemo.tsx`, `uikit/src/book/demo/FolderAccessDemo.tsx`,
  `uikit/src/book/demo/TrayRemoveDemo.tsx`, `uikit/src/book/Making/MakingDemo.tsx`,
  `e2e/kit-next-frame-real-table.spec.ts` (new), `e2e/kit-next-frame-table.spec.ts`,
  `e2e/kit-next-frame-shell.spec.ts`, `e2e/kit-next-book-paper.spec.ts`.
- Reuse: `Flatplan`, `SpreadOnTable`, `DesignTable`, `DesignSurface`, `CoverSet`, `Table`; no new tokens.
- Tests: e2e walk of all 68 scenarios (no `stage rd-book`, no stand-in, a stage part on the table, colour share of the
  table's pixels from a clipped screenshot ≥ 0.2 %); camera pins moved to Design's spread; Back → `Whole book`.
