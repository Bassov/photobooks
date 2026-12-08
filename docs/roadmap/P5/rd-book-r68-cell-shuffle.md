# rd-book-r68-cell-shuffle

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-r68-cell-shuffle
Status: done

## Scope

Round 68 of the redesign stage `rd-book` (Designer parity 2026-12-08, NOT PASS; `rd-book-parity.md` M224, M225; hand-off 4.6). Kit only, new tree (`uikit/next/`).

- [ ] M224: Shuffle in a flatplan cell (`spread-list-panel`), by its button or `S`, moves the photos to their new frames in 240 ms on the spring, with the table's Shuffle move (`.pk-lays-move[data-moving]`, `MOVE_MS`), not a second one
- [ ] M225: on a spread with one fitting layout (9–10) the cell's Shuffle takes the table's off state (`--ink-3`, `aria-disabled="true"`); its click and `S` change nothing
- [ ] New `e2e/kit-next-book-r68-cell-shuffle.spec.ts` at 1440 × 900: photo rect between start and end within 120 ms (painted there), at its new frame by 300 ms (button and `S`); 9–10 off in colour, attribute and paint, frames unchanged by click and `S`; every cell with several layouts keeps ink (all 13 checked)
- [ ] PR body: before → after numbers; every caller of the cell Shuffle path (button, `S`, menu) as fixed or left out with a reason
- **Browser check:** `#/full/spread-list-panel?scenario=Book`: hover 1–2, Shuffle, the photos glide to the new frames; hover 9–10, Shuffle is grey and does nothing
- **Done when:** the new spec and the flatplan, cell-actions, keys specs pass
- **Hard nos:** no edits under `book/LayoutsSheet/**`, `book/scenarios/layouts-shuffle/03-layouts-sheet.ts`, `uikit/next/src/demo/**`, `styles/**`, `ui/**`, `uikit/src/**`, `src/**`, `uikit/scripts/qa.mjs`, `openspec/`
