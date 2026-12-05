## Implementation

- [ ] 1. `StatusLine` edit (action leaves, frame look, `aria-live`) + the rd-foundation card row and its e2e pins
- [ ] 2. `useCamera` + `Table` (camera context, keys, wheel, pan, status place) and the stand-in's natural size
- [ ] 3. `ZoomItem` + `SpreadBar` zoom slot and controlled views
- [ ] 4. `FrameDemo`: `Table`, status timing, `ToastRegion` with `--pk-toast-bottom`; scenarios A14, A15
- [ ] 5. `e2e/kit-next-frame-table.spec.ts`: every R7 check line

## Manual test scenarios

1. `#/full/editor-chrome-toolbar?scenario=Design`: Ctrl + wheel over the sheet zooms at the pointer; `Ctrl 0` back to 86 % with Fit ticked in the menu; Space + drag pans when zoomed, not at fit.
2. `?scenario=Zoom menu`: the menu open above the item, Fit ticked; `100 %` reads 100 %, the tick leaves.
3. `?scenario=Status line`: the line under the rulers' place; a drag over the table shows the next sample; it fades out on release.
