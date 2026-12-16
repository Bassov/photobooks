## Implementation

- [x] 1. Kit: `ReadingOptions.face` passed to `createReader` (`uikit/src/shelf/site/reading.ts`).
- [x] 2. `src/shelf/reader/bookData.ts`: address rule, samples, opened spreads with card slots, placeholder photos.
- [x] 3. `src/shelf/reader/openBook.ts`: the opening (data, decode, open), the failure toast, the face dispatcher.
- [x] 4. `src/shelf/slots/reader.ts` wires both; slot test updated.
- [x] 5. `e2e/polka-site-reader.spec.ts`: the §7 table rows and R1–R9, SH15 Enter.

## Manual test scenarios

1. `/shelf.html?books=8` at 1440 × 900: Enter on the book in hand opens it; → turns; `G` All pages; Esc closes.
   - problem (harness): `agent manual-qa` waits for the editor shell, which `/shelf.html` has none of; covered by
     `e2e/polka-site-reader.spec.ts` (SH15 Enter, R2 keys, R5 `G` + Enter on a cell, Esc), 18/18 passed locally.
