## Implementation

- [x] 1. `src/core/schema.ts`: `COVER_DESIGNS` and `cover.style.design` optional; R4 round-trip test
      (`coverDesign.test.ts` "R4: a book without a design").
- [x] 2. `src/core/coverTone.ts` + test: the kit's tone rule and `stampOn`, the rd-cover-2 4.1 table
      (`coverTone.test.ts`).
- [x] 3. `src/core/coverDesign.ts` + test: `designOf`, `coverFront` boxes / title per design, `titleInk`,
      `spineType`, `fitSpine` (size and `…` cut) (`coverDesign.test.ts`).
- [x] 4. `setCoverStyle { design }` test: stored, one undo step (`bookHistoryCoverDesign.test.ts`); exports in
      `src/core/index.ts`.

## Manual test scenarios

N/A: core only, no UI (P35b and P35p are the callers).
