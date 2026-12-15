## Implementation

- [ ] 1. `photoActions.ts`: `photoZoom`, `zoomPhoto`, `rotatePhoto` (one `Rotate photo` step each), `removePhoto` (+ tests).
- [ ] 2. `PhotoBarHost.tsx`: kit `PhotoBar` in the table placed by `placePhotoBar`; Zoom, Rotate, Caption, Replace, Remove, Esc (+ tests).
- [ ] 3. `SpreadHost.tsx` mounts it for the picked photo; `testing/spreadTestApi.ts` seam (`choose`).
- [ ] 4. `e2e/polka-photo-bar.spec.ts`: A3 six scenarios, A4 Rotate / Remove undo, A5 Replace at both sizes.

## Manual test scenarios

1. Pick a photo on pages 2–3: the dark bar stands centred inside its lower edge; drag Zoom; Rotate; Caption; Replace then Esc; Remove; Ctrl Z after each.
