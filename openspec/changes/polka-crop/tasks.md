## Implementation

- [x] 1. `spread/cropModel.ts` + `cropModel.test.ts`: extent, drag, corner, wheel over the engine's crop. (18 unit
      tests incl. PBT vs `imageCropBox`; stryker 98.4 %)
- [x] 2. `spread/CropHost.tsx` + `CropHost.test.tsx` + `spread.css`: ring, pale photo, line, corners, one step per
      gesture. (21 unit tests; stryker 95.0 %)
- [x] 3. `spread/SpreadHost.tsx`: mount `CropHost` over the paper while a photo is picked. (2 tests in
      `SpreadHost.test.tsx`: picked only; hand held)
- [x] 4. `e2e/polka-crop.spec.ts`: C1–C6 at 1440 × 900 and 1024 × 768. (18 passed; with arrange / place-replace /
      photo-bar 58 passed; `test:e2e:changed:quiet` 31 passed)

## Manual test scenarios

1. Open a spread with photos, click a photo: ring, pale photo past the frame, four corners.
2. Drag the photo, Ctrl Z: one step back, still picked; drag a corner: the bar's zoom follows.
3. Wheel over the photo zooms; over the pale part the page's.

`pnpm agent manual-qa --change polka-crop`: blocked at the welcome screen (header intercepts `start-session`, the
known harness blocker), no scenario reached. Evidence from Playwright instead, at 1440 × 900 and 1024 × 768:

- 1: OK — `e2e/polka-crop.spec.ts` C1 (computed styles, corners on the line's corners, painted pixels, hit order) and
  C2 (pale and frame photo one `currentSrc`, edges ≤ 0.01 px at 100 / 140 / 400 %).
- 2: OK — C3 (drag one step, Ctrl Z restores it, still picked), C4 (corner drag, bar zoom rounded to the kit's 5 %),
  C6 long pan one step.
- 3: OK — C6 wheel (×2 → 110 %, 121 %, no page scroll) and C6 pale click keeps the pick.

ui-review: OK — kit tokens only (`--ink`, `--surface`), no raw colours, no motion; ring `role="img"` labelled
"Photo, selected"; layout smoke by the C1 paint checks at both sizes. [low] a11y — no keyboard pan (the kit has
none either); the keyboard path to zoom is the photo bar's slider.
