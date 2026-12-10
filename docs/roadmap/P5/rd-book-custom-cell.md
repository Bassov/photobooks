# rd-book-custom-cell

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-custom-cell
Status: done

## Scope

- [ ] rd-book-1 B24 (spec 2.6) in the new kit's whole book: the cell of a `Custom` spread (frames drawn or moved by hand in Design) has Shuffle on while some layout suits its photographs (`Flatplan.tsx`: off when `rowFor(s, s.layout)` has fewer than two, in place of `fittingFor`). Shuffle on that cell takes the first layout that suits (`shuffled` in `book/demo/bookOps.ts`: `suiting(p)[0]`, frames relaid level, text and master items kept; nothing changes when none suits) and shows the `layout-gone` toast `Pages X–Y use <layout>. The arrangement you made is gone` with `Undo`, 26 px above the tray (`useBookOps.shuffle` through `withUndo` with key `layout-gone`; the live spread keeps going through the bar's `take`). `Undo` brings back every frame and photograph and the Custom row. A cell that is not Custom shuffles as accepted, with no toast. Unit test: `uikit/next/src/book/demo/customCell.test.ts`.
- **Browser check:** `e2e/kit-next-book-custom-cell.spec.ts` at 1440×900 on `#/demo`: Spread, draw two frames in Design, Arrange (Custom tile), the top bar's `Whole book`: Shuffle on 7–8 is enabled; a press shows the toast with the first suiting layout's name, 36 high, its bottom 26 px above the tray and painted on top; `Undo` → the opened spread has its own frames, its photographs and the pressed `Custom, N frames` tile; without Undo the opened spread is on the layout taken; Shuffle on 3–4 changes the cell with no toast; no console error.
