## Implementation

- [x] 1. `bookOps.ts` + test: single labels and move sentences; moves refused at the ends (`bookOps.test.ts` moveBy,
      moveTo).
- [x] 2. `bookOps.ts` + test: §4's add, duplicate, delete at both ends; the delete toast's words; Undo of both
      (`bookOps.test.ts`, `useBookOps on the single book`; e2e S12, S13).
- [x] 3. `bookOps.ts` + `dropPlaces.ts` (`pageWords`) + test: photos joined on an end laid out on the page
      (`joinedAt`, `dropPlaces.test.ts`; e2e S11).
- [x] 4. `dropPlaces.ts` + test: `gapAt` gives no gap before page 1 or after the last page (`dropPlaces.test.ts`;
      e2e S9, S11).
- [x] 5. `useBookKeys.ts` + `Plan.tsx`: the two sentences for Alt at the four places and a press-move on a single row
      (`Plan.test.ts` staysWords / single ends; e2e S10).
- [x] 6. Scenarios `single-pages/08-ends.ts` (8, 9, 11).
- [x] 7. `e2e/kit-single-ends.spec.ts`: S9–S13 (8 tests pass).

## Manual test scenarios

1. `#/full/single-pages?scenario=Spread carried to the start`: the yellow line after page 1; moving to before page 1
   or after `110` shows no line; a click moves pages 4–5 before 2–3.
2. `Page 1 does not move`: the status line `Page 1 stays the first page`.
3. `Page 1 deleted`: the toast with `Undo`; Undo puts page 1 and pages 2–3 back.

OK (kit: `pnpm agent manual-qa` cannot drive the kit pages; walked by `e2e/kit-single-ends.spec.ts` with the real
pointer and keys: 1 = S9, 2 = S10, 3 = S12; whole-book kit specs + `polka-whole-book` 260 passed).
