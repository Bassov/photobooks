## Decisions

1. **Place by the kit.** P09b's camera fit (insets 40/56/48) is not the kit's `OnTable` place, so `SpreadHost` portals `OnTable` into `.pk-table-view`, outside the camera's content: at fit it stands where "01" stands. `followCamera` turns the camera's fit → now into one transform, so zoom and pan still carry it; portal events still reach the table's hand.
2. **Paper in the kit's box.** `PaperInBox` measures the box; a single page draws a pair's width shifted onto its half; the other half takes no pointer.
3. **Pick by geometry.** `pickBoxes` (frames with a photo; no text, empty or master item) in fractions of `.pk-spread`, topmost first; a press moved > 4 px is a pan.
4. **Keys.** Esc: Replace off → Caption off → let go → whole book; ← → only with nothing picked or typed; none while the camera's hand is taken.
5. **Caption.** Double click opens kit `CaptionField`; Enter is one step `Edit caption`; no room → the kit's toast words.
6. Doors: `kitBook.ts` opens `PaperBox`, `Slot`, `OnTable`, `CaptionField`. Kit tokens only (`spread.css` sets layout, no colours); skill `ui-review` before push.

## Touch-set & Test Plan

- Files: `src/polka/editor/slots/Spread.tsx`, `src/polka/editor/spread/{SpreadHost.tsx,CaptionHost.tsx,usePick.ts,arrange.ts,photoActions.ts,spread.css}`, `src/polka/kitBook.ts`, `src/polka/kitBook.test.ts`, `e2e/polka-spread-arrange.spec.ts`; `scripts/check-polka-tree.mjs`: four `BOOK_MODULES` lines (T1 lists every door line), added once #1211 frees the file.
- Tests: `arrange.test.ts`, `SpreadHost.test.tsx`; e2e A1 (two sizes), A2, pick, A4, camera.
