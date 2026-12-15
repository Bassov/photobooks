## Implementation

- [x] 1. `rowFit.ts` (`needsSign`, `ShuffleSignContext`) + `rowFit.test.ts` (table rows, 114 of 114). Evidence: `rowFit.test.ts` green.
- [x] 2. `FlatplanCell.tsx` + `.css`: `side`, name, the half, the ring, `data-sign` by measure. Evidence: e2e S4–S6.
- [x] 3. `Plan.tsx` (`PageShuffle`, menu name, no carry, opt-in `singlePages`) and `Flatplan.tsx` (cells with `side`, the page's half drawn). Evidence: `Plan.test.ts` single-page case; `polka-whole-book.spec.ts` green.
- [x] 4. Scenarios `single-pages/01-book.ts` (1, 2, 10) and `03-notes.ts` (3, 4, 5).
- [x] 5. `e2e/kit-single-cell.spec.ts` S4–S8: 5 passed locally.

## Manual test scenarios

1. `uikit#/feature/single-pages`, `Whole book: single pages`: page 1 in the right half of its cell, lifted; the empty left half takes no click. OK — covered by S4, S7 in a real Chromium (manual-qa cannot drive the kit's pages).
2. `Single page, notes under the pointer`: the Shuffle sign, tooltip `Shuffle` `S`. OK — S6 (sign 24 × 22, tooltip and key read after a real pointer move).
