## Implementation

- [ ] 1. `useSheet.ts`: the page's side (tiles, counts, contact, `page`, `saveOff`, lists by shape, own in page
      fractions, table in spread fractions) + `useSheet.test.ts`.
- [ ] 2. `BookDemo.tsx` / `SheetDemo.tsx`: the side to the hook; the scenario's contact sheet kept on BookDemo's
      sheet; the turn rule of §5 (sheet carried across the pager's turn).
- [ ] 3. `single-pages/12-sheet.ts`: scenarios 12–20.
- [ ] 4. `e2e/kit-single-pages.spec.ts`: S14–S22.

## Manual test scenarios

1. `#/full/single-pages?scenario=All layouts, last page`: three columns of page tiles, `One per page` pressed;
   Previous → pair tiles, Next → page tiles again, sheet open throughout.
2. `All layouts, page 1`: `Save as template` off.
