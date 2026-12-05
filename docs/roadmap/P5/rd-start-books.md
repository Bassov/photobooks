# rd-start-books

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-start-books
Status: done

## Scope

Redesign program stage `rd-start`, item S3 (Owner 2026-12-05): Start with books in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-start` (4.1, 4.2; screens `01-start`, `27-start-states`), the Designer spec `rd-start` (3 the rows BooksHead / FolderName / BookGrid / BookTile, 4.2, 5, 6 S3, 7 S3). Owner decisions D8 (no interface size), D9 and D10 (D10.5, D10.11). Search (S4), rename and duplicate (S5), the two questions (S6), the drop (S7), reading and the narrow rules (S8) and the bar's menu (S10) are later items: their hooks stay as props.

- [ ] `uikit/next/src/start/`: `BooksHead` (`Your books` 800, `Kept in` the folder's name, the search at rest, the sort as a `ChipTrigger` with its `Menu` 168 wide, `New book…`), `FolderName` (24 tall, `--edge-hover` under the pointer, `--tint-on` pressed, its tooltip 8 px under, left edges in line), `BookGrid` (a list, columns of at least 213, gaps 32 / 46, covers on one line), `BookTile` (the cover is the button that opens the book: lift 3 px with `--shadow-lifted` over `--t-move` and the spring, back down pressed, the ring 2 px offset 3 from the keyboard only; the title cut with an ellipsis and whole in a tooltip only when cut; the line under it; the "…" 28 with `Open`, `Rename`, `Duplicate`, a rule, `Remove…`, 176 wide, 8 px under, right edges in line, `--tint-on` while open)
- [ ] The line under a title (`<n> pages, edited <when>`, the Designer's rule) and the sort's three orders (`Last edited` and `Created` newest first, `Title` A to Z with numbers by value); the sample library gains each book's edited and created dates and a fixed clock
- [ ] Opening a book (the cover, Enter, `Open`) goes to the frame's `Whole book`; `New book…` to `Making the book`
- [ ] Scenarios `start/scenarios/recents-home/`: B01 `Books`, B02 `Tile menu`, B06 `Long title`, B09 `Sort`; `pages/rd-start.ts`: `recents-home` built (demo, scenarios by glob, notes naming the scenarios still to come), the screen built with Start with books as its demo; the index shot of `start` is B01
- [ ] `e2e/kit-next-start-books.spec.ts`
- **Browser check:** `/uikit/next/#/full/recents-home?scenario=Books` at 1440 × 900: the heading row and the nine books; a cover under the pointer lifts, Tab rings it, Enter opens the frame's page; the "…" opens its menu under it; `Sort` (list open, the tick) and each order; `Long title` with its tooltip; the folder's name and its tooltip; `#/` shows the new Start shot
- **Done when:** `e2e/kit-next-start-books.spec.ts` green (spec 3 BooksHead / FolderName / BookGrid / BookTile numbers in B01 at 1440 × 900, sizes ≤ 0.5 px, colours exact; the hover sampled per animation frame; pressed; the focus ring only from the keyboard; Enter opens; the tile menu's box and rows; a long title cut with a tooltip, a short one without; the sort's list, tick and each order; the folder's name hover and tooltip; covers checked by paint once); existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `uikit/scripts/qa.mjs` untouched
