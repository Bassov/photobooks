## Implementation

- [ ] 1. `colours.ts` (+ test): the six swatches, a foreign saved colour first.
- [ ] 2. `coverModel.ts` (+ test): `wordOf(letter)`, the inverse of the book's design word.
- [ ] 3. `CoverScreen.tsx` (+ test): the Design and Colour groups on; picks → `setCoverStyle`, one step each.
- [ ] 4. `coverDesign.parity.test.ts`: the core's rules against the door's on the 4 × 6 × 5 × 3 table.
- [ ] 5. `e2e/polka-cover-designs.spec.ts`: G1–G4; `polka-cover.spec.ts` V4 bar width back in parity.

## Manual test scenarios

1. Open a book in `?ui=polka`, open the Cover: the bar shows Title font, Design (four thumbnails) and Colour (six
   swatches, the book's `#3e3c3b` ringed).
2. Pick _Type only_, then the near-black swatch: the front redraws, the text places turn light; Ctrl Z twice
   returns the colour, then the design.
