## Implementation

- [x] 1. `colours.ts` (+ test): the six swatches, a foreign saved colour first (`colours.test.ts`).
- [x] 2. `coverModel.ts` (+ test): `wordOf(letter)`, the inverse of the book's design word (`coverModel.test.ts`
      `wordOf`).
- [x] 3. `CoverScreen.tsx` (+ test): the Design and Colour groups on; picks → `setCoverStyle`, one step each; the
      photo's slot wraps the set only, so the bar's design thumbnails draw no photo key (`CoverScreen.test.tsx`).
- [x] 4. `coverDesign.parity.test.ts`: the core's rules against the door's on the 4 × 6 × 5 × 3 table (360 cases).
- [x] 5. `e2e/polka-cover-designs.spec.ts`: G1–G4; `polka-cover.spec.ts` V4 bar width back in parity.

## Manual test scenarios

1. Open a book in `?ui=polka`, open the Cover: the bar shows Title font, Design (four thumbnails) and Colour (six
   swatches, the book's `#3e3c3b` ringed).
2. Pick _Type only_, then the near-black swatch: the front redraws, the text places turn light; Ctrl Z twice
   returns the colour, then the design.

`pnpm agent manual-qa`: problem (harness) — both scenarios "expected editor-shell visible / observed missing": the
rig opens `/?perf=1` and cannot reach `?ui=polka`'s Cover. Evidence instead: scenario 1 = e2e G4 (the Design group
reads _Type only_ on an old book) + V4 (the full bar at the kit's rect) + unit "the Colour group: six swatches";
scenario 2 = e2e G3 (design + colour picks, Ctrl Z twice) + G2 (the text places light on `#1d1d1f`).
