# polka-layouts-sheet

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-layouts-sheet
Status: done

## Scope

P15c of `rd-prod-w2` (§10 P15c, the layout-change rule, Musts Y3, Y4), with `rd-prod-w2-2` P15c (after KS6 #1255:
Musts Y7–Y11, Y3 corrected: built-in tiles show their name; w2-2 wins where they differ; rd-prod-w2-1 §6's "tile
keeps its box … centred" is withdrawn). UI ref "03", "06", the kit's `single-pages` scenarios 12–19 (S14, S15,
S19, S22). D8 override: no interface size, no 125/150 % checks. P16b (custom line, Save as template naming) is a
later item.

- [x] `src/polka/editor/slots/Sheet.tsx` replaces the stand-in with the kit's Layouts sheet driven by the product.
- [x] `src/polka/editor/layouts/SheetHost.tsx` (+ test): renders the kit `LayoutsSheet` (through
      `src/polka/kitBook.ts`); the pager-turn rule of w2-2 §5 (Y9: tab and chip kept, list to its top).
- [x] `src/polka/editor/layouts/useSheet.ts` (+ test): `page: getSpreadPageCount(i, n) === 1`; all layouts by photo
      count upward, near-duplicates merged, no search, no Suggested / All split (Owner 2026-11-02); tiles from
      `layouts/thumbs.ts`; `saveOff` with no photo frame; `My templates` = `getSavedTemplates()` of that shape
      (`pages: 1` on a page); contact sheet → `applyCustomLayout` through the engine's grid; Spacing →
      `setSpreadGrid` gutter; Background → `setSpreadBackground`; a tile → `applyTemplate` (one named undo step).
      The layout-change rule as P15b (photos without a frame go back to the tray, `<n> photos left in the tray`).
- **Browser check:** `e2e/polka-layouts-sheet.spec.ts` at 1440 × 900 and 1024 × 768: Y3 (parts and order equal
  "03", built-in tiles named), Y4 (Spacing and Background change the paper and undo), Y7 (page 20 / page 1 tiles as
  S14, frames x + 3 mm on page 1), Y8 (no photo frame: nothing pressed, Save off, page and pair), Y9 (pager turn
  18–19 → 20 → 18–19 as S22), Y10 (`My templates` per shape, S19 line, its menu's rows act), Y11 (contact sheet
  3 × 2 on page 20: six frames 77 × 84.5 mm, one undo step). Visible Musts are checked by paint (rects /
  `elementsFromPoint`).

Lane boundaries: only the files above and `e2e/polka-layouts-sheet.spec.ts` (+ `layouts/thumbs.ts` if a sheet need
is missing). Off limits: `src/polka/kitBook.ts`, `kitBook.test.ts`, `scripts/check-polka-tree.mjs`, `knip.json`,
`src/polka/editor/spread/**`, `slots/Plan.tsx`, `useLayoutsBar.tsx` (call only), `frame/**`, `EditorScreen.tsx`,
`state/**`, other polka lanes, `src/core/**`, `src/editor/**`, `uikit/**`; a kit or door gap goes in the PR body.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green, stryker ≥85 on own files.
- `e2e/polka-layouts-sheet.spec.ts` covers Y3, Y4, Y7–Y11 at both sizes and passes; `e2e/polka-layouts-bar.spec.ts`
  still green; `pnpm test:e2e:changed:quiet` green.
- PR body lists each Must with its test and any gap left out.

## Done

Shipped Y3 (parts in the order of "03", built-in tiles named, opened by click, Enter or Space), Y4 (Margin, Gap and
Background change the paper, one step each, undone), Y7 (page 20 and page 1 as S14, page 1's frames 3 mm right),
Y8 (no photo frame: none pressed, Save off, page and pair), Y9 (the turn keeps the sheet, tab and chip, list at its
top, Save within 1.25 px), Y10 (My templates per shape, S19's line, Duplicate / Rename / Delete), Y11 (contact sheet
3 × 2: six frames 77 × 84.5 mm, the photo in the first, one step). Gaps: `SpreadHost` passes no `onAllLayouts`
(off this lane), so the sheet hears the bar's `All layouts` on the document; Save and the hover preview wait for
P16b and the spread painter.
