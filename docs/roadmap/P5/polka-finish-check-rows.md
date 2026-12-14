# polka-finish-check-rows

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-finish-check-rows
Status: done

## Scope

`[prep]` P40c of `rd-prod-w6` (spec §4 P40c, §9, §10, §11), lane `finish-core`, beside P42a (no shared file). Core
only, no UI. `[lite]`: one new pure module and its test, no spec delta. Files: `src/core/print/finishCheck.ts`
(+ test), one export line in the `src/core/index.ts` barrel (the repo's knip convention for exports P39a uses
later), this item's roadmap doc. Not edited: `preflightText.ts`, `preflight.ts`, `uikit/**`, `src/polka/**`,
`src/editor/**`, `knip.json`, `.dependency-cruiser.cjs`.

- [x] `finishRows({ issues, colors, profile, pageCount })` (pure, zod-free) maps the check's issues and the
      `color-space` photos to the kit's rows `{ kind, text, pages?, shows?, cover?, spreadId?, itemId? }`.
      Severity → kind: `error` → `refuse`, `warning` → `look`, `info` → `told`.
- [x] Every sentence exactly as the spec §4 table says, with singular forms per its Designer decisions. `<Shop>`
      is the profile's name and numbers print through `fmtN`. Safe zone and bleed use today's sentences, because
      rd-cover 4.7 has none for them. A cover row has `cover: true`.
- [x] Two `fine` rows: `<n> pages, within <Shop>’s <min>–<max>` when no page-count rule fired, and `Nothing to
look at in the photos, the text and the cover` when no other row exists.
- [x] Order by the kit's `ordered`; pages by the kit's `pagesWords` (five numbers, then `+N`). `src/core` may
      not import `uikit/` (`kit-through-the-door`), so both are copied into `finishCheck.ts` with the same results.
- [x] Not here: `Text overflows on page 8`, `The cover’s title font did not load` (P27 and P38 add them).
- **Browser check:** none (no UI).

## Done when

- Unit `src/core/print/finishCheck.test.ts`: one case per table row with the exact sentence (singular and
  plural); `45` fig 4's order (`ROWS_REFUSE` without the font row, which waits for P38) from shuffled input;
  `pagesWords` with five pages, then `+N`.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; the existing preflight tests stay unedited and green.

## Done note

`finishRows`, `orderedRows`, `pagesWords` in `src/core/print/finishCheck.ts`, exported from the `src/core` barrel
(knip's ignored-exports entry, `knip.json` unedited). The input's page count is `pageCount`. stryker-diff 100 %
(171 killed); the module's tables are built per call, as `preflightRules()`.
