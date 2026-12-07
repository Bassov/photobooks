## Implementation

- [x] 1. `demo/crop.ts` and `demo/useCrop.ts`: crops by frame, Enter / double click enters, Esc / Enter / press elsewhere ends with the frame selected, arrows 1 % / 10 %, the status sentence — `e2e/kit-next-design-crop.spec.ts` (Enter/Esc, arrows, press elsewhere), 063cd524
- [x] 2. `DesignSurface/CropBox.tsx` + `DesignSurface`: the crop painted on each frame, the press box (drag, wheel), no handles in crop; wiring in `DesignDemo.tsx` / `state.ts` — `kit-next-design-crop.spec.ts` (drag, wheel, paint), 063cd524
- [x] 3. Scenario PD10 and the `photos-in-design` feature in `pages/rd-design.ts` — `kit-next-design-crop.spec.ts` PD10, `pnpm uikit:qa:quick` 63/63
- [x] 4. `e2e/kit-next-design-crop.spec.ts`; index and pager counts in `kit-next-index` / `kit-next-pages` — both green locally, 063cd524

## Manual test scenarios

1. PD10 page at 1440 × 900: hero in crop, no handles; drag far right → photo stops at the frame's edge, no paper; Esc → eight handles back.

- OK (kit demo; agent manual-qa drives the prod editor only): walked by `e2e/kit-next-design-crop.spec.ts` at 1440 × 900 (6/6: PD10 boxes, drag to the stop, arrows, wheel, paint probe of the four inner edges and beside the frame, Esc / press elsewhere → 8 handles) and `pnpm uikit:qa:quick` 63 passed.
