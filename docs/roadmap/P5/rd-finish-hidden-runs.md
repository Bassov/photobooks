# rd-finish-hidden-runs

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-finish-hidden-runs
Status: done

## Scope

Redesign program stage `rd-finish`, cfix round 50 (Designer parity 2026-12-07, NOT PASS; Musts M161–M163): kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-finish` 4.4 (a result is shown once) and 4.5 (the run hidden: the Finish button, toasts). Owner decisions D8, D9, D10.8 / D10.11. M164 / M165 (the book's cover, the en dash) are the neighbour item `rd-finish-book-cover`, not here.

- [ ] M161: every run reaches the top bar's Finish button, not only the PDF's: a Publish or website run started on the sheet and hidden (Esc) shows the ring and number at 69 × 34, the tooltip and `aria-label` `Publishing, …` / `Saving the website, …`, and at its end the toast `The book is online` / `The website is in Sites/dist` with `Show`; a failure nobody has seen gives the triangle and its sentence. `finishOf` reads all three cards; `TOAST_KEY` gains `finish:site`
- [ ] M162: FS08 `Hidden, two runs`: a press on `46 %` opens the sheet with both runs as FS06 (cards 169.02 / 136.14 `Uploading changed files, 64 %` / 73.5 with `Choose folder…` off)
- [ ] M163: a PDF done while hidden keeps its done block until the sheet has been open with it, also when Finish is opened by its button (toast standing or gone): card 202.13, two files, `Open pages` `Open cover`, focus on `Open pages`
- **Browser check:** `/uikit/next/#/full/in-app-publish?scenario=At%20rest` at 1440 × 900: `Publish`, Esc: the Finish button runs with the number and `Publishing, …`; at the end the toast `The book is online` with `Show`; `Show` opens the published card
- **Done when:** new `e2e/kit-next-finish-hidden-runs.spec.ts` green (geometry ≤ 0.5 px, texts exact, timing by `page.clock`); every `e2e/kit-next-finish-*.spec.ts` and `e2e/kit-next-widths.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
