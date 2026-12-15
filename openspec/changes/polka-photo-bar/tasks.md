## Implementation

- [x] 1. `photoActions.ts`: `photoZoom`, `zoomPhoto`, `rotatePhoto` (one `Rotate photo` step each), `removePhoto` (+ tests). (`photoActions.test.ts`, 4973cf71)
- [x] 2. `PhotoBarHost.tsx`: kit `PhotoBar` in the table placed by `placePhotoBar`; Zoom, Rotate, Caption, Replace, Remove, Esc (+ tests). (`PhotoBarHost.test.tsx`, ea7ffc79)
- [x] 3. `SpreadHost.tsx` mounts it for the picked photo; `testing/spreadTestApi.ts` seam (`choose`). (`spreadTestApi.test.ts`, 4973cf71)
- [x] 4. `e2e/polka-photo-bar.spec.ts`: A3 six scenarios, A4 Rotate / Remove undo, A5 Replace at both sizes. (16 passed locally)

## Manual test scenarios

1. Pick a photo on pages 2–3: the dark bar stands centred inside its lower edge; drag Zoom; Rotate; Caption; Replace then Esc; Remove; Ctrl Z after each.
   - problem (harness): `pnpm agent manual-qa` stops at the welcome screen (the header intercepts the start click; known harness block). The scenario is covered by `e2e/polka-photo-bar.spec.ts` (16/16 at 1440 × 900 and 1024 × 768).
