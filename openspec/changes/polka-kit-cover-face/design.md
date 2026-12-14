## Decisions

1. The safe frame moves from `CoverSet`'s `Safe` into `CoverFaceView` (`safe?`, `page?` default `PAGE_MM`), drawn after the face and the photo slot, so `.pk-coverset-face`'s children keep their order. Its CSS rule moves to `CoverFace.css` unchanged. Spine side: the back's right edge, the front's left.
2. The sample's hinge is `shop.safe + 3` (Generic 5 → 8, the product's `coverHingeMm`); the kit's shops carry no hinge field.
3. The K5 `picture?` slot lives where the own image is: `CoverFaceView`'s photo (a `pk-cover-picture` box in the img's place, the crop's turn kept); `CoverSetView` passes it to the front. `CoverPhoto` draws no image, so `CoverPhotoView` only finds the place by either and declares `CoverPhotoState`.
4. `CoverTextState` (typing, light, defaultHover, onBegin, onDraft) in `cover/types`; `SpinePlace` and `CoverTextProps` extend it. `oneLine` moves to `cover/types`; `demo/text` re-exports it.

## Touch-set & Test Plan

- Files: `uikit/src/cover/CoverFace/{CoverFaceView.tsx,CoverFace.tsx,CoverFace.css}`, `CoverSet/{CoverSetView.tsx,CoverSet.tsx,CoverSet.css}`, `SpineField/{Spine,SpineField}.tsx`, `CoverText/CoverText.tsx`, `CoverPhoto/{CoverPhotoView,CoverPhoto}.tsx`, `types.ts`, `demo/text.ts`, `e2e/kit-next-cover-screen.spec.ts` (CV01 pin).
- Reuse: `designs.ts` (`titleFace(cover, faces)`), `shop.ts`, K5 slot pattern.
- Tests: `.test.ts` per View (plain props, picture, markup equals the wrapper's, safe edges); kit cover e2e specs.
