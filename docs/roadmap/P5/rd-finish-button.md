# rd-finish-button

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-finish-button
Status: done

## Scope

Redesign program stage `rd-finish`, item N7 (Owner 2026-12-05): the top bar's Finish button while a run is hidden, kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-finish` (§2 `FinishButton` in `src/frame/FinishButton/`, §3 row `FinishButton`, §4.5, §5 FS07–FS10, §6 N7 check line, §7 N7) and the Studio hand-off `rd-finish` 4.5 (boards `13d`, `44`). Owner decisions D8 (no interface size), D9, D10.8, D10.11. Not here: Publish and website runs in their cards (N6), the sheet's growth (N4), widths (N8).

- [x] `frame/FinishButton/`: `FinishButton` (`pk-topbar-finish`), states `rest | off | run | warn`: run 69 × 34, no padding, the 12 px ring, 6 px, the percent 13.5 / 600 tabular; warn the 13 px triangle before `Finish` (89 wide); a plain `Tooltip` under it, 12 px, right edges together; `aria-label` `Finish. <tooltip>`; a press opens the sheet in every state but `off`
- [x] `TopBar` prop `finish` renders `FinishButton` in place of its plain button (`off` while the book is made; no other Finish prop existed)
- [x] The Finish demo: the button opens the sheet; the hidden runs' number (the lower of two) and sentences joined with a full stop, the PDF's first; a hidden Publish run for FS08 (its card stays at rest until N6)
- [x] Toasts on the frame's region: done while hidden (tick, `Show`, key `finish:pdf` / `finish:publish`, taken away 8 s after it appeared, the clock stopped while the pointer or focus is in the column); failed while hidden (two lines, the triangle, `Show`, stays); both gone when the sheet opens; the triangle in the button until the sheet is opened
- [x] Scenarios FS07 `Hidden`, FS08 `Hidden, two runs`, FS09 `Done while hidden`, FS10 `Failed while hidden` (page `finish-sheet`)
- [x] `e2e/kit-next-finish-button.spec.ts`
- **Browser check:** `/uikit/next/#/full/finish-sheet?scenario=Hidden` at 1440 × 900: the yellow button 69 × 34 at x 1355 with the ring and `46 %`; hover: `Saving the PDF, page 14 of 26` under it, right edges together; a click opens the sheet with the PDF running. `Hidden, two runs`: `46 %`, both sentences. `Done while hidden`: `Finish`, the toast `The PDF is ready` with `Show`, gone after 8 s. `Failed while hidden`: the triangle, 89 wide, Preview 20 px to the left, the two-line toast; `Show` opens the sheet with the failure; closing it: `Finish` again.
- **Done when:** `e2e/kit-next-finish-button.spec.ts` green at 1440 × 900 for every §6 N7 check line, FS07–FS10 (≤ 0.5 px; the triangle and the percent label checked by paint once); existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
