## Implementation

- [x] 1. `StatusLine` edit (action leaves, frame look, `aria-live`) + the rd-foundation card row and its e2e pins (66ab963d; `e2e/kit-next-feedback.spec.ts`)
- [x] 2. `useCamera` + `Table` (camera context, keys, wheel, pan, status place) and the stand-in's natural size (66ab963d; `e2e/kit-next-frame-table.spec.ts` A03, pan)
- [x] 3. `ZoomItem` + `SpreadBar` zoom slot and controlled views (66ab963d; A14)
- [x] 4. `FrameDemo`: `Table`, status timing, `ToastRegion` with `--pk-toast-bottom`; scenarios A14, A15 (66ab963d; A15, `--pk-toast-bottom` tests)
- [x] 5. `e2e/kit-next-frame-table.spec.ts`: every R7 check line (9 tests, 27/27 with `--repeat-each=3`)

## Manual test scenarios

1. `#/full/editor-chrome-toolbar?scenario=Design`: Ctrl + wheel over the sheet zooms at the pointer; `Ctrl 0` back to 86 % with Fit ticked in the menu; Space + drag pans when zoomed, not at fit.
2. `?scenario=Zoom menu`: the menu open above the item, Fit ticked; `100 %` reads 100 %, the tick leaves.
3. `?scenario=Status line`: the line under the rulers' place; a drag over the table shows the next sample; it fades out on release.

- OK 1–3: walked by `e2e/kit-next-frame-table.spec.ts` with a real pointer, wheel and keys (A03 zoom/keys, pan, A14, A15 ×2), 27/27 with `--repeat-each=3`; `pnpm uikit:qa:quick` 63 passed, 0 console errors.
- problem (harness): `pnpm agent manual-qa` drives the product's editor shell, not the kit; kit-only change, not run.
