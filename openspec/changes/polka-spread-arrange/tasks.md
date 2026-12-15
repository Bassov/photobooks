## Implementation

- [x] 1. Book door lines `PaperBox`, `Slot`, `OnTable`, `CaptionField` + `kitBook.test.ts` (16 modules).
- [x] 2. `spread/arrange.ts`: `pickBoxes`, `frameAt`, `followCamera` (`arrange.test.ts`).
- [x] 3. `spread/SpreadHost.tsx` + `spread.css` + `slots/Spread.tsx`: `OnTable` over the table, product paper, camera follow (`SpreadHost.test.tsx`, e2e A1, camera).
- [x] 4. `spread/usePick.ts`: click pick / let go, Esc, ← → (`SpreadHost.test.tsx`, e2e A2, pick).
- [x] 5. `spread/CaptionHost.tsx` + `photoActions.ts`: kit `CaptionField`, one step `Edit caption`, no-room toast (`SpreadHost.test.tsx`, e2e A4).
- [x] 6. `scripts/check-polka-tree.mjs` BOOK_MODULES lines (after #1211 merged).

## Manual test scenarios

1. Open a spread: the paper stands centred above the bar's zone; page 1 and the last page are halves on their side. — manual-qa blocked at the welcome screen (header intercepts start); covered by e2e A1 ×2 sizes: OK.
2. Click a photo, click the table, Esc, ← →, Esc back to the whole book. — manual-qa blocked (same); e2e A2 + pick: OK.
3. Double click a photo, type a caption, Enter; Undo names `Edit caption`. — manual-qa blocked (same); e2e A4: OK.
