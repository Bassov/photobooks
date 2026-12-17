## Decisions

1. Pure `design/photo/photoEdit.ts`: the engine frame → the kit's `Crop` / `PhotoFit`; a kit change → one op and its step word (the kit's `cropReset` → `resetCrop`; turn and straighten through `photoRotate.ts`).
2. One coalesce key per press (`pointerdown` / `keydown` in the section): a slider drag is one step.
3. States: empty → `placePhoto` (P28a); missing → `openReview`; low → `isAssetLowRes`; ppi by `frameDpi`.
4. `CropInDesign` wraps `CropHost` unedited; Enter / Esc / a press outside end crop. Its window listeners live only while in crop and are removed on exit. The wheel is left alone.
5. Opener `useCropOpener` (Enter, double click) in the Photo slot.
6. Door lines: `Inspector/Inspector`, `Inspector/limits`, `GuideLine`, `Rulers`, `TextSection`, `styles`. `PhotoSection` and `crop` reach the kit's sample (`PhotoInFrame` → `paperSrc` → `sample/photos`, T6), so `PhotoPanel` draws the section's markup from kit primitives, as `CropHost` does. `StyledFrame` (`book/demo`) stays out.
7. UI: kit classes and primitives only; nothing new in `docs/design.md`; skill `ui-review` before push.

## Touch-set & Test Plan

- Files: `src/polka/editor/design/photo/{photoEdit.ts,PhotoPanel.tsx,CropInDesign.tsx,cropKeys.ts}` (+ tests), `design/panel/slots/Photo.tsx`, `design/slots/Crop.tsx`, `src/polka/kitDesign.ts` (+ test), `e2e/polka-design-photo-panel.spec.ts`.
- Gate: `scripts/check-polka-tree.mjs` (+ `.test.mjs`): `DESIGN_MODULES` mirrors the new door lines; the T6 allow list is unchanged. `masters/MasterInspector/MasterInspector` leaves `MASTERS_HELD_BACK`: it passes T6 once `Inspector/Inspector` is a Design module (its door line stays KM3's); the test's closed examples move to modules still closed.
- Layer: `CropInDesign` lays `CropHost` out at the stage's next whole px width, scaled back (CropHost's `clientWidth` is whole; Design's stage is fractional), so the pale photo meets the frame's photo within 0.01 px.
- e2e: `e2e/polka-design-inspector.spec.ts` I1 pins Photo above Frame (the section this item adds).
- Tests: unit per file; e2e P4–P7.
