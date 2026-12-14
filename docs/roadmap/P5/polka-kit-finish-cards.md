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

- [ ] New `uikit/src/finish/Cards/PdfCardView.tsx`, `PublishCardView.tsx`, `SiteCardView.tsx`: each card as
      `demo/FinishCards.tsx` draws it today; every value it takes from the demo's hooks, `WORDS` and `SAMPLE_BOOK`
      comes in as a prop (state, sentences, result rows, `waits`, `off?: readonly string[]`, callbacks). No import of
      `demo/` or the sample.
- [ ] New `uikit/src/finish/words.ts`: every sentence of `demo/words.ts` that names nothing of the sample, and one
      function per sentence that does (`goesTo`, `online`, `into`, `books`, `saved`, `cannotWrite`, `counts`,
      `wentUp`, `answered`, …).
- [ ] `demo/FinishCards.tsx` becomes the wrapper (hooks + sample → the three views); `demo/words.ts` builds the
      sample's `WORDS` from `finish/words.ts`.
- [ ] Unit tests for `finish/words.ts` and a render test per view.
- **Browser check:** none beyond the finish kit e2e specs, unedited (no pixel change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green;
  `git grep -n -E "demo/|SAMPLE_BOOK|sample" uikit/src/finish/Cards uikit/src/finish/words.ts` finds no import of the
  demo or the sample; `demo/FinishCards.tsx` holds no JSX of a card's body; the finish kit e2e specs (`git grep -l`
  for `kit-next-finish`/`pk-finish` in `e2e/`) pass unedited.
