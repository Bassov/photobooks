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
