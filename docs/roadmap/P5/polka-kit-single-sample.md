# polka-kit-single-sample

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-single-sample
Status: done

## Scope

`[prep]` KS2 of `rd-prod-w2-1` (§1–§4, §5's KS2 row with S1–S3) as changed by its addendum `rd-prod-w2-2` (§2, §4,
§7's KS2 row: a new `demo/pageLayouts.ts` in place of the edit of `demo/layouts.ts`; the closing page's layout is
`one-per-page` / `One per page`). Lane `kit-book`, after KS1 (#1168), K6 (#1181), KS5 (#1216); KS3, KS4, KS6 build
on it. Off limits: `uikit/src/book/{Flatplan,FlatplanCell,LayoutsSheet}/**`, `uikit/src/book/demo/{bookOps,
useSpreadCarry,dropPlaces,useSheet,SheetDemo}.*`, `uikit/src/{frame,design,masters,settings,shelf,ui,finish}/**`,
every `src/**`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `uikit/scripts/qa.mjs`.
D8: no interface-size checks; D9: no Cyrillic gaps.

- [x] `book/demo/book.ts`: `SampleBook.ends?: "single"` (absent: pairs, drawn as today).
- [x] New `book/demo/singleBook.ts` + test: `SINGLE_BOOK` (56 cells, 110 pages; page 1 the title spread's
      right-hand page, 2–3 … 108–109 the sample's spreads one page earlier, 110 the closing photo `thailand/88`),
      `label`, `named`, `pagerWords`; the tray reads `89 of 91 placed`.
- [x] New `book/demo/pageLayouts.ts` + test: `pageLayouts(side)` (the ten one-page layouts, hand-off 4.2's table
      on both sides), `PAGE_TEMPLATES`, `pageContactSheet` (3 × 2 → 77 × 84.5 mm), `PAGE_OWN`. `demo/layouts.ts`
      is not edited.
- [x] `SpreadOnTable.tsx` and `demo/BookDemo.tsx`: the page of a spread on the table (`side`), pager words, the
      picker `Layouts for this page` with page thumbs; `pages/rd-book.ts` registers the page `single-pages`;
      scenarios `single-pages/06-table.ts` (6 `Page 1`, 7 `Last page, photo selected`).
- [x] New `e2e/kit-single-pages.spec.ts`: S1–S3 of the w2-1 KS2 row, S2 as corrected by w2-2 (pressed thumb
      `One per page`, the second `Full bleed`), by rects.
- **Browser check:** `e2e/kit-single-pages.spec.ts` S1–S3 at 1440 × 900; the existing book pages paint as today.

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- Unit tests of `singleBook.ts` and `pageLayouts.ts` pass.
- `e2e/kit-single-pages.spec.ts` S1–S3 pass at their numbers; every existing `e2e/kit-*.spec.ts` unedited.
- `pnpm uikit:build` + `pnpm uikit:typecheck` green.
- PR body lists each Spec KS2 line (both Specs) and how it is met.
