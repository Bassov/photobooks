# polka-kit-single-ends

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-single-ends
Status: done

## Scope

KS4 of `rd-prod-w2-1` (§2, §3.6, §4, §5's KS4 row with S9–S13, §7, §8; lane order of `rd-prod-w2-2` §7). Lane
`kit-book`, after KS3 (#1245) and KS6 (#1236); the product's P11d builds on it. Off limits:
`uikit/src/book/FlatplanCell/**`, `Flatplan/Flatplan.tsx`, `uikit/src/book/demo/{BookDemo,SheetDemo,useSheet}.*`,
`LayoutsSheet/**`, `InsertLine/**`, `uikit/src/{frame,cover,design,masters,settings,shelf,finish,ui,kit}/**`, every
`src/**`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `uikit/scripts/qa.mjs`. D8: no
interface-size checks; D9: no Cyrillic gaps.

- [ ] `Flatplan/Plan.tsx`: a single page's row pressed and moved 4 px lifts nothing and says `Page 1 stays the first
page` / `Page 110 stays the last page` while the button is held.
- [ ] `Flatplan/useBookKeys.ts`: Alt ↑ ↓ on a single page, Alt ↑ on the first pair, Alt ↓ on the last pair move
      nothing and say the two sentences.
- [ ] `demo/bookOps.ts` + test: labels and move sentences by the product's labels; the ends' add, duplicate and
      delete of §4 with the delete toast's words.
- [ ] `demo/useSpreadCarry.ts` + `demo/dropPlaces.ts`: no gap before page 1 or after the last page for a carried
      spread or carried photos; photos dropped on a page: `Added. The page laid itself out again.`
- [ ] Scenarios `single-pages/08-ends.ts` (8, 9, 11).
- [ ] New `e2e/kit-single-ends.spec.ts`: S9–S13 by rects, `elementsFromPoint` and pixels.
- **Browser check:** `e2e/kit-single-ends.spec.ts` S9–S13 at 1440 × 900; the whole book's existing kit specs,
  `e2e/kit-single-cell.spec.ts` and `e2e/polka-whole-book.spec.ts` stay green.

## Done when

- `pnpm typecheck`, `pnpm uikit:typecheck`, `pnpm knip` green; unit tests pass; stryker ≥ 85 on own files.
- `e2e/kit-single-ends.spec.ts` S9–S13 pass; `e2e/kit-*` specs naming `Flatplan` or `single-pages`,
  `e2e/kit-single-cell.spec.ts` and `e2e/polka-whole-book.spec.ts` still green; `pnpm test:e2e:changed:quiet` green.
- `pnpm uikit:build` + `pnpm uikit:typecheck` green.
- PR body lists each check S9–S13 with its test.
