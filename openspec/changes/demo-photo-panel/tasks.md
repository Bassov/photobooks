## Implementation

- [x] 1. Failing e2e `e2e/kit-next-demo-fix-photo-panel.spec.ts` (Zoom, Fill ↔ Fit, Reset crop, Remove, Caption in `#/demo` Design) — 4 red before the fix, 4 green after.
- [x] 2. `PhotoSection` controlled Fill / Fit and Zoom, `onResetCrop` — spec tests 1–2.
- [x] 3. `Slot` `fit`; `DesignSurface` paints Fit and captions — spec tests 2, 4.
- [x] 4. `FramePanel` + `DesignDemo`: crop, looks, `Remove from frame` as one Undo step — spec tests 1, 3.

## Manual test scenarios

1. `#/demo?scenario=Design`, click the hero: Zoom to 150 → the photo grows; `Reset crop` → back; `Fit` → whole photo with paper around; `Fill` → back; type a caption → printed under the hero; `Remove from frame` → empty frame, Ctrl Z → photo back.

OK (e2e stand-in, kit demo; see memory manual-qa cannot drive the kit): `e2e/kit-next-demo-fix-photo-panel.spec.ts` walks scenario 1 in `#/demo` Design, 4/4 passed.
