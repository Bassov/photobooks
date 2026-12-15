# polka-finish-door-parts

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-finish-door-parts
Status: done

## Scope

`[prep]` KF4 of `rd-prod-w6` (spec §3 the Finish door; KF1–KF3 rows name door lines that did not land; §5 P39a
Part/Product table): open `src/polka/kitFinish.ts` to the kit's Finish parts P39a `polka-finish-sheet` needs. No
visible change. Only `src/polka/kitFinish.ts`, `scripts/check-polka-tree.mjs` (+ its test), and `knip.json` /
`.dependency-cruiser.cjs` if their gates ask. Off limits: `uikit/**`, `src/polka/finish/**`, `src/polka/editor/**`,
other `src/polka/kit*.ts` doors, `src/core/**`, `src/editor/**`, `src/site/**`, `src/shelf/**`. D8, D9 hold.

- [x] `kitFinish.ts`: one `export *` line per kit module of `uikit/src/finish/` P39a needs (`BookSide`,
      `CheckList`, `PdfOptions`, `RunBlock`, `words`, `check`, `options`, `run`, `cards`, `hidden`,
      `FinishSheet/useGrow`) whose closure T6 allows and that passes the app's strict tsc; a part that does not is
      left out and named in the PR.
- [x] `FINISH_MODULES` lists the same modules, in the same order.
- [x] A name two `export *` lines both export gets a named re-export line; T1 accepts exactly the listed ones.
- [x] Unit test pinning the new `FINISH_MODULES` entries and the named lines.
- **Browser check:** none (no visible change).

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; `kitFinish.ts` and `FINISH_MODULES`
  list the same set; the PR body lists each added line and any part left out with the reason.

## Done

- 2026-12-15: 11 module lines added to `kitFinish.ts` and `FINISH_MODULES`. `Cards/PdfCardView`,
  `Cards/PublishCardView`, `Cards/SiteCardView` held back: the app's `exactOptionalPropertyTypes` refuses them and
  `Cards/shared` (`isDisabled: true | undefined`, `off: … | undefined`); the kit is off limits here. `check.ts`'s
  `CheckList` type clashes with the `CheckList` part (TS2308): new `FINISH_PICKS` holds
  `export { CheckList } from …/CheckList/CheckList` and `export type { CheckList as CheckState } from …/check`.
