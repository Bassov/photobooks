# rd-finish-pdf-run

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-finish-pdf-run
Status: done

## Scope

Redesign program stage `rd-finish`, item N5 (Owner 2026-12-05): the PDF card's run, results and failure in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-finish` 4.4 and 4.6 and the Designer spec `rd-finish` (§3 `RunBlock`, `FailBlock`, `ResultFoot`, §4.4, §5 pdf-export PE10–PE15, §6 N5, §7 N5). Owner decisions D8 (no interface size), D9 and D10 (D10.8: the hidden run is drawn once, on the sheet's page). The growth of the sheet (N4), the uploads (N6) and the Finish button (N7) are later items; `FailBlock` stays a standalone component with props (settings T6 reuses it).

- [ ] `uikit/next/src/finish/RunBlock/` (`ProgressRow` `state="run"`, grid gap 9, label 13.5 / 500, percent 12 / 400, the 3 px line, the line of words 12.5 / 1.45 `--ink-2`; 56.02 tall in the PDF card), `FailBlock/` (triangle 14, head 13.5 / 600, reason 12.5 / 1.45 `--ink-2`), `ResultFoot/` (`Save PDF` 93, `Saving PDF…` 132, `Open pages` 106, `Open cover` 105, `Open PDF` 94, `Try again` 91)
- [ ] The PDF card's state machine `rest → run → done | fail` in `finish/demo/state.ts` and the kit's clock (12 s: `Page n of 26` to 86 %, `Cover` to 94 %, `Saving the files`; a booklet: pages to 60 %, `Sheet k of 7` (`of 4`) to 95 %, `Saving the file`); a scenario at a run's moment stands 3 s, then runs on to Done
- [ ] `progressbar` named by the card's title with `aria-valuetext` step and percent; the busy button `isPending`; one hidden `role="status"` line per card; the failure's head and reason `role="alert"`; focus moves to the card's button when the card changes state
- [ ] Scenarios PE10 Saving, PE11 Imposing, PE12 PDF ready, PE13 Booklet ready, PE14 Ready photos not read, PE15 Failed; `e2e/kit-next-finish-pdf-run.spec.ts`
- **Browser check:** `/uikit/next/#/full/pdf-export?scenario=Saving` at 1440 × 900: the PDF card 169.02 tall, `Page 14 of 26`, `46 %`, `Saving PDF…` busy; it runs on to `PDF ready` (202.13, `Open pages`, `Open cover`); `Failed` shows the yellow `Try again`
- **Done when:** `e2e/kit-next-finish-pdf-run.spec.ts` green: PE10–PE15 heights and words, the run to Done under `page.clock`, focus moves to the card's button, `progressbar` values, `isPending`; numbers from `measure.json`, sizes ≤ 0.5 px, colours exact; one paint check of the failure's yellow `Try again`; `e2e/kit-next-finish-sheet.spec.ts`, `-check`, `-options` and the other `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
