# polka-kit-finish-parts

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-finish-parts
Status: done

## Scope

`[prep]` KF1 of `rd-prod-w6` (spec §3 KF1 row; lane `kit-finish`): the kit's Finish parts as plain modules. No pixel
changes: the kit draws exactly what it draws today. Only `uikit/src/finish/**`. Off limits:
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/**`, `uikit/src/cover/**`,
`uikit/src/book/**`, `uikit/src/frame/**`, `src/editor/**`, `src/core/**`; no kit e2e edited. Door lines are KF2's
(`scripts/check-polka-tree.mjs` is held by #1165).

- [x] New `uikit/src/finish/check.ts`: from `demo/check.ts` the types (`CheckKind`, `Shown`, `CheckRow`,
      `CheckList`, `CHECKING`), `KIND_WORD`, `CHECK_WORDS`, `pagesWords`, `shownOf`, `ordered`, `needsNote`
      (`viewOf` and the `ROWS_*` stay in demo).
- [x] New `finish/options.ts`: `BOOKLETS`, `Booklet`, `PdfOptionsValue`, `OPTIONS_AT_REST`, `OPTIONS_WORDS` with
      `bleedOn(mm, shop)`, `summary`, `checkFor`, `makes(value, { pages, sheets, cover })`; the sample's numbers stay
      in `demo/options.ts`, which calls it.
- [x] New `finish/run.ts`: `Run`, `pctWords`, `valueText` (the clocks stay in demo).
- [x] `PdfOptions.tsx` takes `bleedNote` and `makes` by props; `BookSide.tsx` takes a `face?: ReactNode` slot drawn
      in place of its cover (the demo passes `CoverFace`), no `cover/` import.
- [x] Unit tests for the three new modules.
- **Browser check:** none beyond the finish kit e2e specs, unedited (no pixel change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green;
  `finish/check.ts`, `options.ts`, `run.ts` hold no sample numbers; `BookSide` imports nothing from `cover/`; the
  finish kit e2e specs (`git grep -l` for `kit-next-finish`/`pk-finish` in `e2e/`) pass unedited.

## Done

- 2026-12-14: `finish/check.ts`, `options.ts`, `run.ts` with unit tests; the demo modules keep the sample's rows,
  sheets, cover size, bleed (`BLEED_NOTE`) and clocks and re-export what their importers use. `PdfOptions` takes
  `bleedNote` and `makes`; `BookSide` takes `face`, which `FinishDemo` fills with `CoverFace`. The door lines and the
  `FINISH_MODULES` entries are KF2's. The 14 finish kit e2e specs (280 tests) pass unedited.
