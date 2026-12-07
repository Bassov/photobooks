## Implementation

- [x] 1. `demo/fonts.ts`: `state`, `titleFace` fallback, no fetch, mending in the reader, `withAdded`; `CoverDemo` uses it (e2e "mending", CV31 "nothing is fetched")
- [x] 2. `FontButton` `wrong` (TSX + CSS) (e2e CV31 `buttonWrong`)
- [x] 3. `FontList`: the unloaded row with its triangle and tooltip; the standing foot under a refused one (e2e CV31–CV33, "a refused file`s warning")
- [x] 4. Scenarios CV31–CV33 (`31-cover-font-missing.ts`)
- [x] 5. `e2e/kit-next-cover-font-missing.spec.ts`: CV31–CV33 numbers, tooltip, mending, another font, paint probe (8 passed)

## Manual test scenarios

1. `#/full/cover-editor?scenario=Font did not load` at 1440 × 900: wrong button, row with triangle + tick, foot, title in Schibsted Grotesk; hover the triangle → tooltip.
2. Same, `Add a font file…` with `uikit/next/public/fonts/sample/Lato-Regular.ttf` → every mark gone, the title in Lato.
3. `Unloaded font that is not the title's`: row triangle only, no foot, button at rest.

Agent manual-qa cannot drive the kit (it waits for the product's editor shell): scenarios 1–3 are walked by `e2e/kit-next-cover-font-missing.spec.ts` (8 passed locally) and `pnpm uikit:qa:quick` (63 passed, 0 console errors).
