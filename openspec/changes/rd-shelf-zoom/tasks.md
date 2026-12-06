## Implementation

- [x] 1. `shelf/site/zoom.ts`: transform state, eased / instant changes, pan clamp, Ctrl wheel, plain-wheel pan, pinch, drag, the 1.02 return, the zoom bar (`ps-zoombar`, `ps-zoom-n`, rule, `ps-zoom-fit`) — `e2e/kit-next-shelf-zoom.spec.ts` (8 tests)
- [x] 2. `shelf/site/reader.ts`: create the zoom before the area's listeners, `shown()` bounds, keys `+` `−` `0`, Esc layers, other keys fit first, Play stops, fit on open / close / resize, `zoomTo` — RD05 keys, Esc layers, Play / refusals tests
- [x] 3. `shelf/site/reader.css`: the zoom bar and the zoomed state (opacity 0, cursor, touch-action, easing) — RD05 boxes + paint, RD14
- [x] 4. `reading.ts` `start.zoom`; scenarios RD05 `Zoomed 2×`, RD14 `Phone, zoomed` — `kit-next-pages.spec.ts` green
- [x] 5. `e2e/kit-next-shelf-zoom.spec.ts` — 8 passed; `kit-next-shelf-*` + `kit-next-pages` 65 passed

## Manual test scenarios

1. `#/full/site-lightbox?scenario=Zoomed%202%C3%97`: the book at 200 %, the zoom bar at the foot, bar and strip gone; drag pans to the limit; Fit returns.
2. `Spread`: Ctrl + wheel over a photo zooms about it; `+` `−` `0`; Esc leaves zoom, a second Esc closes the book.
3. `Phone, zoomed`: the same bar on the page; Fit returns to the page.

- OK (1–3): walked by `e2e/kit-next-shelf-zoom.spec.ts` on the kit page (RD05 boxes + paint, Fit, keys, Ctrl wheel, pan limit, pinch, Esc layers, RD14). `pnpm agent manual-qa` drives the prod editor only and cannot open `/uikit/next/` (kit-only PR); kit `uikit:qa:quick` 63 passed.
- ui-review: tokens `--ink` / `--on-ink` / `--yellow` / `--t-move` from the kit, Fit hover + `--yellow` focus ring, group `Zoom` labelled, keys `+ − 0 Esc`, no easing under reduced motion; no findings.
