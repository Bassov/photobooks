# polka-kit-finish-hidden

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-finish-hidden
Status: done

## Scope

`[prep]` KF3 of `rd-prod-w6` (spec §3 KF3 row; lane `kit-finish`, last of KF0–KF3): the kit's Finish card types and
hidden-run logic out of the demo. No pixel or behaviour change. Only `uikit/src/finish/**` and `src/polka/kitFinish.ts`
(door lines). Off limits: `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`,
`src/polka/README.md` (a needed line goes in the PR body), every other `src/polka/**` file, every other `uikit/src/**`
tree, `src/editor/**`, `src/core/**`; no kit e2e edited. The product Finish host (P39a) is a later item.

- [x] New `uikit/src/finish/cards.ts`: the card types of `demo/state.ts` (`RowCard`, `PdfCard`, `PublishCard`,
      `SiteCard`, `PdfWhy`, `PublishWhy`, `SiteWhy`).
- [x] New `uikit/src/finish/hidden.ts`: `finishOf`, `pdfEnd`, `publishEnd`, `siteEnd`, `HiddenCards`, `HiddenEnd`,
      `DONE_TOAST_MS`, `TOAST_KEY`, `SHOW`, `SEE_WHY`; each run's step comes in as an argument in place of
      `pdfStep(pct)`, `publishStep`, `siteStep`, and a card's end sentences (the book's) as its words; no import of
      `demo/` or the sample. `hiddenStart` stays in the demo.
- [x] `demo/state.ts`, `demo/hidden.ts` re-export from the new modules; `demo/FinishDemo.tsx` passes its steps and
      `WORDS`.
- [x] Door lines for `cards.ts`, `hidden.ts` and the KF1/KF2 modules whose closure T6 allows: listed in the PR body,
      not in `src/polka/kitFinish.ts`; T1 pins that file to `FINISH_MODULES` in `scripts/check-polka-tree.mjs`
      (off limits, held by #1196).
- [x] Unit tests for `finish/hidden.ts`: each end function per card state, `finishOf` per run mix; pure.
- **Browser check:** none beyond the finish kit e2e specs, unedited (no pixel change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the unit tests
  pass; `git grep -n -E "demo/|sample" uikit/src/finish/cards.ts uikit/src/finish/hidden.ts` finds no import; the
  finish kit e2e specs pass unedited.

## Done

- 2026-12-15: `finish/cards.ts` holds the card types; `finish/hidden.ts` holds `finishOf(open, cards, steps)` (each
  run's step a `(pct) => string`; the running and failed sentences from `finish/words.ts`), `pdfEnd` / `publishEnd`
  / `siteEnd(open, card, words)` (the card's done status, failure and reasons, the book's), `HiddenCards` (no
  `booklet`: the PDF's step carries it), `HiddenEnd`, `HiddenSteps`, `EndWords` and the toast constants.
  `demo/state.ts`, `demo/hidden.ts` re-export; `FinishDemo` passes `pdfStep(pct, booklet)`, `publishStep`,
  `siteStep` and `WORDS`. The door lines are in the PR body (T1). 141 finish kit e2e tests pass unedited.
