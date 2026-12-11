## Implementation

- [x] 1. Engine: `Spread.ground` drawn with the kit's paper type, `caption` text style (`engine.test.ts`; 081218a0).
- [x] 2. `siteSpreadOf` carries ground and photo captions; `sampleHero` / `designedHero` (`designed.test.ts`; 081218a0).
- [x] 3. Sets `hero` (at rest) and `designed` (R2) wired to RD16 and PV06; Preview's title from the sample (081218a0).
- [x] 4. Zoom asks 3840 (`book3d.test.ts` `zoomFiles`; 081218a0).
- [x] 5. e2e: checks 6, 7 (`kit-next-demo-book-site.spec.ts`); shelf-preview and paper-site take the book's values.

## Manual test scenarios

1. `#/full/site-preview-mode?scenario=Spread%202`: Preview reads `Thailand, summer 2026`, `3–4 / 110`; ArrowRight
   twice: pages 7–8 with 05 bleeding on the left page and 06 on the right; `+` zooms in.
2. `#/full/site-lightbox?scenario=A%20spread%20made%20in%20Design`: pages 7–8 with the Hairline, the own style turned
   4°, the Title and Body.

- OK 1 (Playwright, `kit-next-demo-book-site.spec.ts` + `kit-next-shelf-preview.spec.ts` PV03): title, `3–4 / 110`,
  7–8 boxes ≤ 0.5 px, zoom → `-3840`, 21–22 painted Black, 109–110 text only. Agent manual-qa does not drive the kit.
- OK 2 (Playwright, `kit-next-paper-site.spec.ts` PV06, RD16): designed 7–8, both text frames painted in All pages.
- `pnpm uikit:qa:quick`: 63 passed. UI review: pass (kit tokens, `+`/`0` keys, empty and happy spreads).
