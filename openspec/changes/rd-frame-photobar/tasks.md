## Implementation

- [ ] 1. `placePhotoBar` (centre, 10 px up, 8 px clamp, upper place) and `PhotoBar` (toolbar, zoom slider, four buttons, tints, focus ring, Esc)
- [ ] 2. `PhotoPiece` demo (440 × 176 piece as the table, selection, live zoom, recompute on resize) and the photos with credits
- [ ] 3. Scenarios C01–C06 under `frame/scenarios/photo-bar/`; `pages/rd-frame.ts` lists the page
- [ ] 4. Components card `255-photo-bar.tsx`: the nine cells of `32`
- [ ] 5. `e2e/kit-next-frame-photobar.spec.ts`: the R8 check line in C01–C06 and the card

## Manual test scenarios

1. `#/feature/photo-bar` at 1440: each scenario; hover, press and Tab the bar; drag the zoom thumb; toggle Caption / Replace; Esc lets the photo go, a click brings it back.
2. `#/components/photo-bar`: the nine cells.
