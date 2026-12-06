## Implementation

- [x] 1. `finish/demo/options.ts`: the setting's type, `summary()`, `makes()`, the bleed words, `checkFor()`; `state.ts` keeps `options` (e2e "the four summaries", "picking")
- [x] 2. `finish/PdfOptions/` (Disclosure, Segmented, Switch) with its CSS; the PDF card renders it; `FinishDemo` keeps the setting (e2e "PE06 Options open")
- [x] 3. Scenarios PE06 Options open, PE07 No bleed, PE08 Booklet 2 a side, PE09 Booklet 4 a side no bleed (e2e "PE07–PE09")
- [x] 4. `e2e/kit-next-finish-options.spec.ts`: §6 N3 checks, the paint check of the cover's rows (5 passed; `e2e/kit-next` 312 passed)

## Manual test scenarios

1. `/uikit/next/#/full/pdf-export?scenario=Options open`: body 106.13, `None` picked, switch on, `3 mm, from Generic`.
2. Pick `4 pages a side`, switch bleed off: two lines of words, body 124.25; close Options: `Booklet of 4 pages a side, no marks, no cover`.
3. `?scenario=May refuse`: open Options, pick `2 pages a side`: the three cover rows are gone; `None` brings them back.

- OK 1–3: walked by `e2e/kit-next-finish-options.spec.ts` at 1440 × 900 (5 passed): boxes, words, the keyboard path, the cover's rows gone by `elementsFromPoint`. Agent `manual-qa` drives the product's editor shell, not the kit's `#/full` pages; kit check `pnpm uikit:qa:quick` 63 passed, 0 console errors.
- UI review (skill `ui-review`): pass; tokens only, ui parts unchanged, controls named, keyboard covered.
