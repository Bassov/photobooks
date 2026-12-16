## Implementation

- [x] 1. `endpaperModel.ts` (+ test): tint, words, `same`, shown paper, `sheetPlace`, the crop against the sheet.
      `src/polka/cover/endpaperModel.test.ts` (cff01e3c).
- [x] 2. `useEndpaperPhoto.ts` (+ test): select, crop steps, Remove + toast, drop on the sheet, the switch.
      `src/polka/cover/useEndpaperPhoto.test.ts` (cff01e3c).
- [x] 3. `EndpaperScreen.tsx` + `endpaper.css` (+ test): sheet, words, notes, photo, selection, bar.
      `src/polka/cover/EndpaperScreen.test.tsx` (cff01e3c).
- [x] 4. `slots/Endpaper.tsx` draws the screen for the view's side. `src/polka/editor/slots/Endpaper.test.tsx`,
      `EditorScreen.test.tsx` (cff01e3c).
- [x] 5. `e2e/polka-endpapers.spec.ts`: N1–N3, N5 vs the kit page, `test.fixme` until P36b's PlanHost line (cff01e3c).

## Manual test scenarios

N/A: no product path opens the Endpaper screen until P36b adds the PlanHost cell line (component tests stand in).
