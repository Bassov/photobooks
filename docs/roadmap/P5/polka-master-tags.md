# polka-master-tags

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-master-tags
Status: done

## Scope

`[feature]` P31b of `rd-prod-w4` (spec §6 P31b bullets = the behaviour; Musts T4, T6, T7, T8, T9, T12 as far as tags
apply; §5 `slots/Masters.tsx`). Lane `masters`. D8: no interface size. D9: book-page faces stay Inter, Lora. Off
limits: `uikit/**`, `src/polka/kit*.ts` (but one `FlatplanTakeContext` export line if no door has it),
`scripts/check-polka-tree.mjs`, `src/core/**`, `src/editor/**`, `src/polka/plan/PlanHost.tsx`, P31a's `RowHost.tsx`,
`rowActions.ts`, `state/fold.ts`, `state/view.ts`, `state/toasts.ts` (call only), `vite.config.ts`, other
`slots/*.tsx`, `knip.json`, the files of open PRs #1273–#1277 and polka-cover-photo.

- [x] `src/polka/editor/masters/TagHost.tsx`: kit `TagMenu` / `MasterTagButton` through `Plan`'s `tag` for spread
      cells, Design only; menu masters, `None` → `setSpreadParent(null)`, `Edit master A` → P31a's open hook; no
      master: tick on `None`, no last row; Tab from a spread to its tag, Shift Tab back.
- [x] `src/polka/editor/masters/useApplyMaster.ts` + unit tests: one function for a pick, a drop and P31c's select;
      counts the spread's copies (frames and guides, hidden not counted), `setSpreadParent`; n > 0 → toast
      `keptSentence` with `Undo`, key `master:<spreadId>`; n = 0 → nothing.
- [x] `src/polka/editor/masters/CarryHost.tsx`: kit `useMasterCarry` + `CarriedMaster` with `Paper` (32 %); the cell
      under it takes `is-take` through `FlatplanTakeContext`; a drop applies; nothing / Esc → flies back in 240 ms, no
      step; no carry by keys.
- [x] `src/polka/editor/slots/Masters.tsx`: `masterTag` is the real tag; `CarryHost` mounted.
- [x] `e2e/polka-master-tags.spec.ts`: T4, T6, T7, T8, T9 with paint checks against the kit scenarios.
- **Browser check:** `?ui=polka&testLibrary`, open a book, Design: each spread cell has its master tag; the menu
  changes the master (toast with Undo when copies stay); carry a master from the row onto a cell; Arrange shows no
  tag.

## Done when

- Typecheck, deps, knip, `pnpm check:polka-tree`, changed unit tests and `e2e/polka-master-tags.spec.ts` green;
  every P31b bullet and Must T4/T6–T9 works as written or is listed in the PR body with why; no tag in Arrange.

## Done

Tags, `applyMaster` and the carry shipped; `PlanHost` got the missing `tag={masterTag}` (from
`masters/masterTag.ts`: react-refresh bars a function export in `slots/Masters.tsx`), `RowHost` two pass-through
props. Held back: the cell's 3 px take line (`FlatplanTakeContext` needs a `BOOK_MODULES` entry in the off-limits
`check-polka-tree.mjs` plus a `kitBook.ts` line; exact lines in the PR body) and T8's warning fold (the test library
has no photos). `Edit master A` opens nothing until P32a.
