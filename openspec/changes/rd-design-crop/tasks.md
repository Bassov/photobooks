## Implementation

- [ ] 1. `demo/crop.ts` and `demo/useCrop.ts`: crops by frame, Enter / double click enters, Esc / Enter / press elsewhere ends with the frame selected, arrows 1 % / 10 %, the status sentence
- [ ] 2. `DesignSurface/CropBox.tsx` + `DesignSurface`: the crop painted on each frame, the press box (drag, wheel), no handles in crop; wiring in `DesignDemo.tsx` / `state.ts`
- [ ] 3. Scenario PD10 and the `photos-in-design` feature in `pages/rd-design.ts`
- [ ] 4. `e2e/kit-next-design-crop.spec.ts`; index and pager counts in `kit-next-index` / `kit-next-pages`

## Manual test scenarios

1. PD10 page at 1440 × 900: hero in crop, no handles; drag far right → photo stops at the frame's edge, no paper; Esc → eight handles back.
