## Implementation

- [x] 1. `coverNote` narrow option and `NOTE_NARROW` (`coverNote.test.ts`)
- [x] 2. The Cover cell watches its width; ▲ `font` under 248 (e2e CV49, window drag)
- [x] 3. The note's tooltip by pointer and focus; Esc, Enter, leave, press (e2e live test)
- [x] 4. Scenarios CV49, CV50 (+ long font name) and `BookAt.tip`
- [x] 5. `e2e/kit-next-cover-rd-cover-cell-note.spec.ts` with the C22 numbers and two paint checks

## Manual test scenarios

1. CV50 at 1440 × 900: the Cover cell lifted, the ink tooltip `The title font Lato did not load` under the note.
2. CV49 at 1280 × 800: ▲ `font`; Tab to the cell → the tooltip at once; Esc → gone, focus stays; Enter → the Cover.
