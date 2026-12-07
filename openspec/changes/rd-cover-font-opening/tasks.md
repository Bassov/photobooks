## Implementation

- [x] 1. `coverNote` gains the font's note (font missing first, the photo's in the name), `fontLostLine` / `fontToast` in `fontWords.ts` (e2e `coverNote` table test)
- [x] 2. `FlatplanCell` Cover cell: the note's description line (`aria-describedby`) (e2e CV35)
- [x] 3. The opening toast: `OpeningToastContext`, `CoverDemo` (book fonts, once, `Show` → Cover with the list open), `BookDemo` queues it after the photos' (e2e CV34, both toasts)
- [x] 4. Scenarios CV34 (+ the two-toast companion), CV35, CV47, CV48 (`34-cover-font-opening.ts`)
- [x] 5. `e2e/kit-next-cover-rd-cover-font-opening.spec.ts` (10 passed)

## Manual test scenarios

1. CV34 at 1440 × 900: the two-line toast with `Show`; `Show` → the Cover, the Title font list open, focus on `Lato`; `Whole book` → no toast.
2. CV47: the Cover cell `Cover` ▲ `font missing`; open the Cover, add the sample font, back → `no photo`.

OK (by e2e walk; agent manual-qa cannot drive the kit's `#/full` pages): both scenarios are driven end to end by `e2e/kit-next-cover-rd-cover-font-opening.spec.ts` (CV34 toast + `Show` + no second toast; CV47 mend → `no photo`), green locally; `pnpm uikit:qa:quick` 63/63.
