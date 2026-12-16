# polka-endpapers

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-endpapers
Status: done

## Scope

P36a of `rd-prod-w5` (spec §7 P36a, Musts N1–N3, N5; §11 "one endpaper photo across the sheet"). D8 override: no
interface size, no 125/150 % checks. UI ref `uikit#/feature/endpapers`. N4 and the one `plan/PlanHost.tsx` line
(endpaper cells open via `openEndpaper(side)`) move to P36b `polka-cover-pager` (#1279 holds PlanHost).

- [ ] `src/polka/editor/slots/Endpaper.tsx`: draws `EndpaperScreen` for `state/view.ts`'s `endpaper` side.
- [ ] `src/polka/cover/EndpaperScreen.tsx` (+ test): the kit's `EndpaperSheet`, `EndpaperBar`, `EndpaperPhotoView`
      in their classes (the Cover door holds them back: T6 `SpreadPaper.css`, `paperSrc`; app tsc in
      `EndpaperBar.tsx`, `PhotoInFrame.tsx`), as P34d drew `CoverPhotoView`.
- [ ] `src/polka/cover/endpaperModel.ts` (+ test): the sheet's tint (`tintOf` of the cover's colour), its words
      (`wordsOn`), `same` (the back shows the front's), the stored crop read against the sheet.
- [ ] `src/polka/cover/useEndpaperPhoto.ts` (+ test): drop → `setEndpaperPhoto`; select, crop →
      `setEndpaperCrop`; `Remove` → the op with no id + toast `Photo removed from the endpaper`; the switch →
      `setEndpapersSame` (one undo step).
- [ ] `e2e/polka-endpapers.spec.ts`: N1–N3, N5 at 1440 × 900 against `/uikit/#/full/endpapers?scenario=<name>&still=1`;
      `test.fixme('needs P36b PlanHost line')` while no product path opens the screen.
- **Browser check:** with P36b's cell line: Front endpaper plain in the book's tint, a tray photo dropped across
  the sheet, selected, cropped, removed with the toast; the back with the switch off differs.
