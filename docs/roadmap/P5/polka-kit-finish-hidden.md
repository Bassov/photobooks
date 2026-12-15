# polka-kit-finish-hidden

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-finish-hidden

## Scope

`[prep]` KF3 of `rd-prod-w6` (spec §3 KF3 row; lane `kit-finish`, last of KF0–KF3): the kit's Finish card types and
hidden-run logic out of the demo. No pixel or behaviour change. Only `uikit/src/finish/**` and `src/polka/kitFinish.ts`
(door lines). Off limits: `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`,
`src/polka/README.md` (a needed line goes in the PR body), every other `src/polka/**` file, every other `uikit/src/**`
tree, `src/editor/**`, `src/core/**`; no kit e2e edited. The product Finish host (P39a) is a later item.

- [ ] New `uikit/src/finish/cards.ts`: the card types of `demo/state.ts` (`RowCard`, `PdfCard`, `PublishCard`,
      `SiteCard`, `PdfWhy`, `PublishWhy`, `SiteWhy`).
- [ ] New `uikit/src/finish/hidden.ts`: `finishOf`, `pdfEnd`, `publishEnd`, `siteEnd`, `HiddenCards`, `HiddenEnd`,
      `DONE_TOAST_MS`, `TOAST_KEY`, `SHOW`, `SEE_WHY`; each run's step comes in as an argument in place of
      `pdfStep(pct)`, `publishStep`, `siteStep`, and a card's end sentences (the book's) as its words; no import of
      `demo/` or the sample. `hiddenStart` stays in the demo.
- [ ] `demo/state.ts`, `demo/hidden.ts` re-export from the new modules; `demo/FinishDemo.tsx` passes its steps and
      `WORDS`.
- [ ] Door lines in `src/polka/kitFinish.ts` for `cards.ts`, `hidden.ts` and the KF1/KF2 modules whose closure the
      door check allows.
- [ ] Unit tests for `finish/hidden.ts`: each end function per card state, `finishOf` per run mix; pure.
- **Browser check:** none beyond the finish kit e2e specs, unedited (no pixel change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the unit tests
  pass; `git grep -n -E "demo/|sample" uikit/src/finish/cards.ts uikit/src/finish/hidden.ts` finds no import; the
  finish kit e2e specs pass unedited.
