## Implementation

- [x] 1. `LayoutsSheet/sheet.ts`: the `Sheet` interface (values and callbacks, `page?`, `saveOff?`) with `SheetTab`,
      `SheetChip`, `CHIPS`, `BACKGROUNDS`, the steppers' and sliders' limits; `demo/useSheet.ts` re-exports them.
- [x] 2. `LayoutsSheet/words.ts`: `framesWord`, `customName` (moved; `demo/custom.ts` re-exports), `chipsName(page)`,
      `noTemplates(page, none, photos)` (§3.1).
- [x] 3. `LayoutsSheet.tsx` takes a `Sheet` (no `demo/` import); §3.3 `data-page`, words, `Save as template` off on
      `saveOff`; `LayoutsSheet.css` §3.2's seven `[data-page]` rules.
- [x] 4. `Making/timing.ts`: the timing and geometry `Making.tsx` reads (moved; `demo/making.ts` re-exports);
      `MakingPhoto.tone` in place of `cover/photoTone`; `MakingDemo.tsx` moves to `book/demo/` and passes the tone.
- [x] 5. Component tests: `LayoutsSheet` from a plain `Sheet` (snapshot without the new props, `page`, the four empty
      rows, `saveOff` on a pair and a page); `Making` draws `tone`; `timing.ts` values.

## Manual test scenarios

N/A: no product user yet; the kit's layouts-sheet and making e2e specs pass unedited.
