## Implementation

- [x] 1. `useSheet.ts`: the page's side (tiles, counts, contact, `page`, `saveOff`, lists by shape, own in page
      fractions, table in spread fractions) + `useSheet.test.ts` (11 tests, 88d96a83).
- [x] 2. `BookDemo.tsx` / `SheetDemo.tsx`: the side to the hook; the scenario's contact sheet kept on BookDemo's
      sheet; the turn rule of §5 (sheet carried across the pager's turn) — e2e S22 (88d96a83).
- [x] 3. `single-pages/12-sheet.ts`: scenarios 12–20 (88d96a83).
- [x] 4. `e2e/kit-single-pages.spec.ts`: S14–S22 — 14/14 pass locally (88d96a83).

## Manual test scenarios

1. `#/full/single-pages?scenario=All layouts, last page`: three columns of page tiles, `One per page` pressed;
   Previous → pair tiles, Next → page tiles again, sheet open throughout.
2. `All layouts, page 1`: `Save as template` off.

manual-qa: not run (the harness cannot drive the kit, see PR); both scenarios are covered by e2e S14, S15, S22 — OK.
