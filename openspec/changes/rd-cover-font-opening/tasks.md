## Implementation

- [ ] 1. `coverNote` gains the font's note (font missing first, the photo's in the name), `fontLostLine` / `fontToast` in `fontWords.ts`
- [ ] 2. `FlatplanCell` Cover cell: the note's description line (`aria-describedby`)
- [ ] 3. The opening toast: `OpeningToastContext`, `CoverDemo` (book fonts, once, `Show` → Cover with the list open), `BookDemo` queues it after the photos'
- [ ] 4. Scenarios CV34 (+ the two-toast companion), CV35, CV47, CV48
- [ ] 5. `e2e/kit-next-cover-rd-cover-font-opening.spec.ts`

## Manual test scenarios

1. CV34 at 1440 × 900: the two-line toast with `Show`; `Show` → the Cover, the Title font list open, focus on `Lato`; `Whole book` → no toast.
2. CV47: the Cover cell `Cover` ▲ `font missing`; open the Cover, add the sample font, back → `no photo`.
