# polka-kit-finish-cards

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-finish-cards
Status: done

## Scope

`[prep]` KF2 of `rd-prod-w6` (spec §3 KF2 row; lane `kit-finish`): the kit's Finish cards as views by props. No pixel
changes: the kit draws exactly what it draws today. Only `uikit/src/finish/**`. Off limits:
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/**`, `uikit/src/cover/**`,
`uikit/src/book/**`, `uikit/src/frame/**`, `src/editor/**`, `src/core/**`, `src/project/**`; no kit e2e edited. Door
lines of KF1 and KF2 go into KF3 or a later door item (`scripts/check-polka-tree.mjs` is held by #1170).

- [x] New `uikit/src/finish/Cards/PdfCardView.tsx`, `PublishCardView.tsx`, `SiteCardView.tsx`: each card as
      `demo/FinishCards.tsx` draws it today; every value it takes from the demo's hooks, `WORDS` and `SAMPLE_BOOK`
      comes in as a prop (state, sentences, result rows, `waits`, `off?: readonly string[]`, callbacks). No import of
      `demo/` or the sample.
- [x] New `uikit/src/finish/words.ts`: every sentence of `demo/words.ts` that names nothing of the sample, and one
      function per sentence that does (`goesTo`, `online`, `into`, `books`, `saved`, `cannotWrite`, `counts`,
      `wentUp`, `answered`, …).
- [x] `demo/FinishCards.tsx` becomes the wrapper (hooks + sample → the three views); `demo/words.ts` builds the
      sample's `WORDS` from `finish/words.ts`.
- [x] Unit tests for `finish/words.ts` and a render test per view.
- **Browser check:** none beyond the finish kit e2e specs, unedited (no pixel change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green;
  `git grep -n -E "demo/|SAMPLE_BOOK|sample" uikit/src/finish/Cards uikit/src/finish/words.ts` finds no import of the
  demo or the sample; `demo/FinishCards.tsx` holds no JSX of a card's body; the finish kit e2e specs (`git grep -l`
  for `kit-next-finish`/`pk-finish` in `e2e/`) pass unedited.

## Done

- 2026-12-14: `finish/Cards/PdfCardView`, `PublishCardView`, `SiteCardView` (and `Cards/shared.tsx`: the focus on a
  change of state, `Starts`, `isOff`, moved from the demo) draw each card from props; `off` draws a button off by its
  label. `finish/words.ts` holds `SHEET_WORDS`, `PDF_WORDS`, `PUBLISH_WORDS`, `SITE_WORDS`, `COPIED` and one
  function per sentence that names a book; `demo/words.ts` fills them with the sample. `demo/FinishCards.tsx` maps
  the demo's state to the views (step, files, reasons). The door lines of KF1 and KF2 are KF3's or a later door
  item's. The 14 finish kit e2e specs (280 tests) pass unedited.
