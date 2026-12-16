## Implementation

- [ ] 1. `useSheet.ts`: the store (open, tab, chip, grid size) and the `Sheet` from the book (tiles, counts, pressed, saveOff, acts) + `useSheet.test.tsx`.
- [ ] 2. `thumbs.ts`: the kit's `Landscape + two portraits` + test.
- [ ] 3. `SheetHost.tsx` and `slots/Sheet.tsx`: the kit sheet, keyed by spread; the bar's `All layouts` bound + `SheetHost.test.tsx`.
- [ ] 4. `e2e/polka-layouts-sheet.spec.ts`: Y3, Y4, Y7–Y11 at both sizes.

## Manual test scenarios

1. Open a spread in Arrange, press `All layouts`: the sheet beside the table; a tile takes its layout; Spacing and Background change the paper; Undo reverts.
