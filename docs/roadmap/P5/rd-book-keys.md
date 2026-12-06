# rd-book-keys

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-keys
Status: done

## Scope

Redesign program stage `rd-book`, item B4 (Owner 2026-12-05): focus and the keys of the whole book in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` 4.7 (`33` row 1, editor.css `.fp-cell:focus-visible`) and the Designer spec `rd-book` (§3 row FlatplanCell, §4.7, §5 WB04, §6 B4, §7 B4), with rd-cover-3 4.10.3 (the cell is the one Tab stop; its focus is the queryable `:focus-visible` that C22 and B21 build on). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). B21 and C22 are not built here; a spread carried is B7. `pages/rd-book.ts` is not edited (the scenario turns built through its glob).

- [ ] `book/FlatplanCell/`: every cell takes focus (`tabIndex` given by the book), the ring 2 px ink, 4 px away, radius 3 around the paper and its label row on `:focus-visible`; the label row's `Shuffle` and "…" show with it and take no Tab stop
- [ ] `book/Flatplan/`: roving focus, one Tab stop for the whole book (the cell last focused, else the first spread); ← → reading order, ↑ ↓ the column, Home and End the first and last spread; Enter opens (the cover and the endpapers only where a stage opens them); `S`, Del, Alt ↑, Alt ↓ on spreads only; Shift F10 opens a spread's menu; focus stays with a moved spread and goes to the next one after a delete; the status line `Pages 7–8 moved before 5–6`
- [ ] `book/demo/bookOps.ts`, `book/demo/BookDemo.tsx`: a spread moved one place earlier or later, the pages numbered again, the sentence for the status line
- [ ] `frame/ShortcutsSheet/shortcuts.ts`: `Open the spread` (Enter), `Previous, next spread` (← →), `Shuffle the spread` (S) back; the sheet has 31 rows
- [ ] Scenario WB04 `Keyboard focus`
- [ ] `e2e/kit-next-book-keys.spec.ts`; `e2e/kit-next-frame-shortcuts.spec.ts` row count 28 → 31
- **Browser check:** `/uikit/next/#/full/spread-list-panel?scenario=Keyboard%20focus` at 1440 × 900: pages 11–12 ringed with `Shuffle` and "…" shown; arrows walk, Enter opens, `S` shuffles, Del deletes with `Undo`, Alt ↑ moves the spread and the status line says so; Tab leaves the book in one step
- **Done when:** `e2e/kit-next-book-keys.spec.ts` green at 1440 × 900: WB04 ring 2 px ink offset 4 radius 3 on the cell (sizes ≤ 0.5 px, colour exact) and painted (clipped screenshot pixels); one Tab stop; each key of 4.7 doing its action; the Shortcuts sheet's 31 rows; `e2e/kit-next-frame-shortcuts.spec.ts` (28 → 31) and the other `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
