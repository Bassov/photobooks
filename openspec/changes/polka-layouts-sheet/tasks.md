## Implementation

- [x] 1. `useSheet.ts`: the store (open, tab, chip, grid size) and the `Sheet` from the book (tiles, counts, pressed, saveOff, acts) + `useSheet.test.tsx` (b95246e8).
- [x] 2. `thumbs.ts`: the kit's `Landscape + two portraits` + test (b95246e8).
- [x] 3. `SheetHost.tsx` and `slots/Sheet.tsx`: the kit sheet, keyed by spread; the bar's `All layouts` bound + `SheetHost.test.tsx` (b95246e8).
- [x] 4. `e2e/polka-layouts-sheet.spec.ts`: Y3, Y4, Y7–Y11 at both sizes (16/16 green; `polka-layouts-bar.spec.ts` 12/12).

## Manual test scenarios

1. Open a spread in Arrange, press `All layouts`: the sheet beside the table; a tile takes its layout; Spacing and Background change the paper; Undo reverts.
   - problem (harness entry, not reached): `pnpm agent manual-qa` enters through the old welcome screen, not `?ui=polka`; the walk is `e2e/polka-layouts-sheet.spec.ts` Y3 (open by click, Enter and Space, a tile one step, close gives the focus back) and Y4 (Margin, Gap, Background painted, Control+Z) at 1440 × 900 and 1024 × 768: OK.
