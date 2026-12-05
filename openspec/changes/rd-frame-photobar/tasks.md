## Implementation

- [x] 1. `placePhotoBar` (centre, 10 px up, 8 px clamp, upper place) and `PhotoBar` (toolbar, zoom slider, four buttons, tints, focus ring, Esc) — `e2e/kit-next-frame-photobar.spec.ts` C01–C06
- [x] 2. `PhotoPiece` demo (440 × 176 piece as the table, selection, live zoom, recompute on resize) and the photos with credits — C01 Esc / click, C05 clamp
- [x] 3. Scenarios C01–C06 under `frame/scenarios/photo-bar/`; `pages/rd-frame.ts` lists the page — "the registry" test
- [x] 4. Components card `255-photo-bar.tsx`: the nine cells of `32` — "the components card" test
- [x] 5. `e2e/kit-next-frame-photobar.spec.ts`: the R8 check line in C01–C06 and the card — 13 passed; `kit-next-*` 160 passed

## Manual test scenarios

1. `#/feature/photo-bar` at 1440: each scenario; hover, press and Tab the bar; drag the zoom thumb; toggle Caption / Replace; Esc lets the photo go, a click brings it back.
2. `#/components/photo-bar`: the nine cells.

- OK: 1 — Playwright walk at 1440 × 900 (agent manual-qa cannot drive the kit): C01 with Rotate hovered, C02, C05 (bar over both sides of the 190 px photo), C06 (bar inside the upper edge) look as board `32`; interactions are covered by the e2e (real hover, mouse down, Tab, keys, drag, Esc).
- OK: 2 — the card shows the nine cells: hover tint, yellow focus ring on Replace, held Remove, the halo at 160 %, Caption / Replace on, narrow, upper.
- OK: `pnpm uikit:build && pnpm uikit:qa:quick` 63 passed, 0 failed.
