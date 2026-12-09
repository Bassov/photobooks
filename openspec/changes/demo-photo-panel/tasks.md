## Implementation

- [ ] 1. Failing e2e `e2e/kit-next-demo-fix-photo-panel.spec.ts` (Zoom, Fill ↔ Fit, Reset crop, Remove, Caption in `#/demo` Design).
- [ ] 2. `PhotoSection` controlled Fill / Fit and Zoom, `onResetCrop`.
- [ ] 3. `Slot` `fit`; `DesignSurface` paints Fit and captions.
- [ ] 4. `FramePanel` + `DesignDemo`: crop, looks, `Remove from frame` as one Undo step.

## Manual test scenarios

1. `#/demo?scenario=Design`, click the hero: Zoom to 150 → the photo grows; `Reset crop` → back; `Fit` → whole photo with paper around; `Fill` → back; type a caption → printed under the hero; `Remove from frame` → empty frame, Ctrl Z → photo back.
