## Implementation

- [x] 1. `src/polka/kitFrame.ts`, `src/polka/kitBook.ts`: one `export * from` line per closed part that passes the
      product's gates (5 + 7; 11 held back, see the roadmap item); tests `kitFrame.test.ts`, `kitBook.test.ts`
      (each line resolves, the door re-exports exactly those modules).
- [x] 2. `scripts/check-polka-tree.mjs`: T1 takes both doors (`FRAME_MODULES`, `BOOK_MODULES`); T6 "closed door"
      (`importClosure`, `checkClosedDoor`); `check-polka-tree.test.mjs` "T6 fails a closed door whose line reaches
      the demo through a type import" and "T6 allows ui, core, frame, book and three Start parts only".
- [x] 3. `.dependency-cruiser.cjs` `door-takes-components` (+ `kit-through-the-door`), `knip.json` entries,
      `src/polka/README.md` line.

## Manual test scenarios

N/A (no UI; the doors have no importer yet).
