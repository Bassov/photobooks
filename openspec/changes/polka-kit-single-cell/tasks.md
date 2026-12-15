## Implementation

- [x] 1. `rowFit.ts` (`needsSign`, `ShuffleSignContext`) + `rowFit.test.ts` (table rows, 114 of 114).
- [x] 2. `FlatplanCell.tsx` + `.css`: `side`, name, the half, the ring, `data-sign` by measure.
- [x] 3. `Plan.tsx` (`PageShuffle`, menu name, no carry) and `Flatplan.tsx` (cells with `side`, the page's half drawn).
- [x] 4. Scenarios `single-pages/01-book.ts` (1, 2, 10) and `03-notes.ts` (3, 4, 5).
- [x] 5. `e2e/kit-single-cell.spec.ts` S4–S8.

## Manual test scenarios

1. `uikit#/feature/single-pages`, `Whole book: single pages`: page 1 in the right half of its cell, lifted; hovering the empty left half does nothing.
2. `Single page, notes under the pointer`: the Shuffle sign, tooltip `Shuffle` `S`.
