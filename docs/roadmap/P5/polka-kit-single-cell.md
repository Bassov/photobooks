# polka-kit-single-cell

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-single-cell
Status: done

## Scope

KS3 of `rd-prod-w2-1` (§2, §3.1, §5's KS3 row with S4–S8, §7, §8; lane order of `rd-prod-w2-2` §7). Lane
`kit-book`, after KS2 (#1226); KS4 and the product's P11d build on it. Off limits: `uikit/src/book/demo/{BookDemo,
SheetDemo,useSheet,bookOps,useSpreadCarry,dropPlaces}.*`, `single-pages/12-sheet.ts`, `Flatplan/useBookKeys.ts`,
`SpreadMenu/**`, `InsertLine/**`, `uikit/src/{frame,design,masters,settings,shelf,ui,finish}/**`, every `src/**`,
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `uikit/scripts/qa.mjs`. D8: no interface-size
checks; D9: no Cyrillic gaps.

- [x] `FlatplanCell.tsx` + `.css` (3.1): `side` → `data-side`, name `Page <label>`, the half's paper and row, the
      ring around the half; `data-sign` on the right end by measure, given to `end` by a context.
- [x] New `FlatplanCell/rowFit.ts` + test: the hand-off 4.3 table's five rows and 114 of 114.
- [x] `Flatplan/Plan.tsx`: a single page's cell (name, Shuffle's word in a span, the sign's tooltip `Shuffle` `S`,
      no carry); `Flatplan/Flatplan.tsx`: the single sample's first and last cells with `side`, each drawn as its
      half of the spread.
- [x] Scenarios `single-pages/01-book.ts` (1, 2, 10) and `03-notes.ts` (3, 4, 5).
- [x] New `e2e/kit-single-cell.spec.ts`: S4–S8 by rects, `elementFromPoint` and pixels.
- **Browser check:** `e2e/kit-single-cell.spec.ts` S4–S8 at 1440 × 900; the whole book's existing kit specs and
  `e2e/polka-whole-book.spec.ts` paint as today.

## Done when

- `pnpm typecheck`, `pnpm uikit:typecheck`, `pnpm knip` green; unit tests pass.
- `e2e/kit-single-cell.spec.ts` S4–S8 pass; `e2e/kit-*` specs naming `Flatplan` and `e2e/polka-whole-book.spec.ts`
  still green; `pnpm test:e2e:changed:quiet` green.
- `pnpm uikit:build` + `pnpm uikit:typecheck` green.
- PR body lists each check S4–S8 with its test.
