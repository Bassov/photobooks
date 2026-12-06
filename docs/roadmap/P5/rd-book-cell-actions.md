# rd-book-cell-actions

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-cell-actions
Status: done

## Scope

Redesign program stage `rd-book`, item B3 (Owner 2026-12-05): a spread's actions in the whole book in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` 4.7 (`02`, `33` row 1) and the Designer spec `rd-book` (§3 rows FlatplanCell and SpreadMenu, §5 WB02, WB03, WB05, WB07, §6 B3, §7 B3), with rd-cover-3 B3 (the right end takes no room while away) and rd-masters B3 (a third place after the "…", empty in Arrange). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). Keys and focus are B4; a spread carried is B7. `pages/rd-book.ts` is not edited (the scenarios turn built through its glob).

- [x] `book/FlatplanCell/`: the label row's right end, `Shuffle` 72 × 22 and the "…" 24 × 22 (2 px apart, radius 6, 600 12, the "…" `--tint-on` while open), there under the pointer, with focus inside and while the menu is open, else away taking no room; the third place (`tag`) after the "…", empty; a scenario's cell drawn as under the pointer
- [x] `book/SpreadMenu/`: the "…" and its menu, 188 wide, 6 px under it, right edges together: `Add spread after`, `Duplicate`, a rule, `Delete`
- [x] `book/demo/bookOps.ts`: add (one empty frame a page, `2 empty`), duplicate (layout and photos), delete with the toast `Spread deleted. Its 2 photos are back in the tray.` and `Undo` putting it back in its place, Shuffle; the pages numbered again; at 120 pages the toast `A book takes up to 120 pages.`; the last spread refused with `A book needs at least one spread.`
- [x] `book/Flatplan/`, `book/demo/BookDemo.tsx`: the operations wired into the whole book; the cells after a change glide to their places in 240 ms; a deleted spread's photos unplaced in the tray; the spread on the table keeps its live state at its new place
- [x] Scenarios WB02 `Spread under the pointer`, WB03 `Spread menu`, WB05 `Spread added`, WB07 `Spread deleted`
- [x] `e2e/kit-next-book-cell-actions.spec.ts`
- **Browser check:** `/uikit/next/#/full/spread-list-panel?scenario=Book` at 1440 × 900: the pointer on a spread shows `Shuffle` and "…"; the "…" opens the menu; `Add spread after` gives `2 empty` after it, `Duplicate` a copy, `Delete` the toast with `Undo`; `Spread deleted`: `Undo` puts pages 23–24 back
- **Done when:** `e2e/kit-next-book-cell-actions.spec.ts` green at 1440 × 900: WB02 pages 23–24 at (871, 427.5) lifted 4 px on the hover shadow, `Shuffle` 72 × 22 at (1038, 528.25), "…" 24 × 22 at (1112, 528.25), no third place; the right end away takes no room (the count's box to 265) and under the pointer 98 wide, 12 after the count's box; WB03 menu 188 × 107 at (948, 556), rows 28, the rule, the "…" `--tint-on`; the hover row and the open menu checked by paint; WB05 `13–14  2 empty`, the pages after it +2; add and duplicate from the menu, the close-up 240 ms; WB07 the toast with the photo count, the tray's count, `Undo` restoring; the 120-page toast; the last spread's refusal; sizes ≤ 0.5 px, colours exact; `e2e/kit-next-book-flatplan.spec.ts` (its right-end pin now "hidden" instead of "absent") and the other `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
