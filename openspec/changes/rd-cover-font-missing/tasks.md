## Implementation

- [ ] 1. `demo/fonts.ts`: `state`, `titleFace` fallback, no fetch, mending in the reader, `withAdded`; `CoverDemo` uses it
- [ ] 2. `FontButton` `wrong` (TSX + CSS)
- [ ] 3. `FontList`: the unloaded row with its triangle and tooltip; the standing foot under a refused one
- [ ] 4. Scenarios CV31–CV33 (`31-cover-font-missing.ts`)
- [ ] 5. `e2e/kit-next-cover-font-missing.spec.ts`: CV31–CV33 numbers, tooltip, mending, another font, paint probe

## Manual test scenarios

1. `#/full/cover-editor?scenario=Font did not load` at 1440 × 900: wrong button, row with triangle + tick, foot, title in Schibsted Grotesk; hover the triangle → tooltip.
2. Same, `Add a font file…` with `uikit/next/public/fonts/sample/Lato-Regular.ttf` → every mark gone, the title in Lato.
3. `Unloaded font that is not the title's`: row triangle only, no foot, button at rest.
