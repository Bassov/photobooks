# rd-frame-digit-dash

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-frame-digit-dash
Status: done

## Scope

Redesign program stage `rd-frame`, round 52 (Designer parity 2026-12-07, NOT PASS; Owner 2026-12-05): Must M175 (the parity file's M167), kit only, new tree `uikit/next/` only. Design: Studio kit.css `.k-nd`, kit.js `ranges`; the shared helper `ui/NumRange` from rd-finish-book-cover, used as it is. Owner decisions D8 (no interface size), D9, D10. M168 (menu key hint) is rd-foundation's.

- [x] M175: the frame draws the Studio's wide dash between digits: the pager under the spread (`7–8 / 26`: label 58.38, text 46.38, dash 8.7), so the bar is Arrange 650.38 at x 394.81 (also on the 1024 window), Design 491.38 at x 324.31; Undo's tooltip `Undo Shuffle on pages 7–8`: text 158.5, tooltip 234.5 × 28
- [x] the `LABEL_GAP` allowance in `e2e/kit-next-frame-shell.spec.ts` (and its copy in `e2e/kit-next-book-layouts-bar.spec.ts`) goes; the Studio's widths are pinned
- [x] `e2e/kit-next-rd-frame-digit-dash.spec.ts`
- **Browser check:** `/uikit/next/#/full/editor-chrome-toolbar?scenario=Spread` at 1440 × 900: the pager's `7–8` has the long dash; hover Undo on `Unsaved changes`: `pages 7–8` has it too.
- **Done when:** `e2e/kit-next-rd-frame-digit-dash.spec.ts` and `e2e/kit-next-frame-shell.spec.ts` pin the numbers above ≤ 0.5 px with no allowance (the dash checked by paint); `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**`, `src/**` untouched
