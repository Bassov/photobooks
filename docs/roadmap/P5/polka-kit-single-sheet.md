# polka-kit-single-sheet

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-single-sheet
Status: done

## Scope

KS6 of `rd-prod-w2-2` (§3, §4, §5, §6's scenarios 12–20, §7's KS6 row with S14–S22), on the single page and `side`
of `rd-prod-w2-1` (§1–§4). Lane `kit-book`, after KS1 (#1168), KS5 (#1216), KS2 (#1226). Off limits:
`uikit/src/book/{Flatplan,FlatplanCell,InsertLine,LayoutsSheet}/**`, `uikit/src/book/demo/{bookOps,useSpreadCarry,
dropPlaces,layouts,pageLayouts}.*`, `uikit/src/{frame,design,masters,settings,shelf,finish,ui}/**`, every `src/**`,
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `uikit/scripts/qa.mjs`, `docs/design.md`.
D8: no interface-size checks; D9: no Cyrillic gaps.

- [x] `book/demo/useSheet.ts` + test: with the page's side, tiles from `pageLayouts(side)` or the one-page
      templates, counts `{ all: 10, mine: <one-page templates> }`, `pageContactSheet`, `page: true`, `saveOff` when
      the page's layout has no frame, `Template N` over the one-page list; without a side the sheet as today.
- [x] `book/demo/SheetDemo.tsx` / `book/demo/BookDemo.tsx`: the page's side to the hook; the turn rule of §5 (the
      sheet stays open, tab and chip kept, tiles of the new shape at once, `.pk-lsheet-body` at its top, a shown
      layout dropped, a menu closed, a typed name kept).
- [x] New scenarios `book/scenarios/single-pages/12-sheet.ts` (12–20 of §6).
- [x] `e2e/kit-single-pages.spec.ts` gains S14–S22 (1440 × 900, ± 0.5 px, colours exact; paint checks where the
      check is about what is seen).
- **Browser check:** `e2e/kit-single-pages.spec.ts` S1–S3 and S14–S22 at 1440 × 900; the pair spreads' sheet
  (`kit-next-book-layouts-sheet` LS03–LS08) as today.

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`,
  `node --test scripts/design-doc.test.mjs` green.
- Unit tests of `useSheet.ts` pass.
- `e2e/kit-single-pages.spec.ts` S1–S3 still pass and S14–S22 pass at their numbers; every other
  `e2e/kit-*.spec.ts` unedited (`kit-next-book-layouts-sheet` LS03–LS08 pass as they are).
- `pnpm uikit:build` green (+ `uikit:qa:quick` where the script exists).
- PR body lists each Spec KS6 line and how it is met.
