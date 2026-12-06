# rd-book-flatplan

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-flatplan
Status: done

## Scope

Redesign program stage `rd-book`, item B2 (Owner 2026-12-05): the whole book (flatplan) in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` (`02`) and the Designer spec `rd-book` (§3 rows Flatplan, FlatplanCell; §4.11 the whole book in other windows; §6 B2; §7 B2), with the addendum `rd-cover-3` (3.3, 4.10.4: the label row). Owner decisions D8 (no interface size), D9 and D10 (D10.11: the rule of 4.11). Uses B1's `SpreadPaper` and R5's `Tray` read-only; `pages/rd-book.ts` is not edited (the feature turns built through its glob).

- [ ] `book/Flatplan/` and `book/FlatplanCell/` (`.tsx`, `.css`): the cover (right half), the front endpaper, the 13 spreads, the back endpaper and the back cover (left half) in reading order; cell 266 × 123.75 = paper 266 × 99.75 on `--shadow-object` + label 24; a spread under the pointer lifts 4 px on the hover shadow
- [ ] The label row of rd-cover-3 4.10.4: the notes group (page numbers, 11 / 400 `--ink-3`), the count's box with `1 empty` (ink) 12 px after them, the right end's place (not rendered until B3); the count is in the cell's name
- [ ] The rule of 4.11: 19 px at the sides, `repeat(auto-fill, minmax(max(232px, calc((100% - 72px) / 5)), 1fr))`, gaps 18 / 20, room above `max(24, round(0.44 × free))` when the grid fits with 48 to spare, else 24; 24 under; a book taller than the table scrolls inside it
- [ ] A click on a spread opens it on the table; `Whole book` in the top bar returns; the sample book's other spreads as the Studio's engine planned them
- [ ] Scenarios WB01 `Book`, WB08 `Window 1024`, WB09 `Book of 78 pages` as a file under `book/scenarios/spread-list-panel/`
- [ ] `e2e/kit-next-book-flatplan.spec.ts`
- **Browser check:** `/uikit/next/#/full/spread-list-panel?scenario=Book` at 1440 × 900: 17 cells in five columns, the grid at 19, 140; `7–8` then `1 empty`; a click on 7–8 opens it, `Whole book` comes back. `?scenario=Window%201024`: four columns, the book scrolls. `?scenario=Book%20of%2078%20pages`: 43 cells, it scrolls
- **Done when:** `e2e/kit-next-book-flatplan.spec.ts` green: WB01 grid x 19, y 140, 5 × 266, gaps 18 / 20, 17 cells, label 24; the 4.11 table at its six widths; open and back; rd-cover-3's label row (checked by paint once); existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
