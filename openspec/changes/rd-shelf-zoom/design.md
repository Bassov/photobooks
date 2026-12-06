## Decisions

1. `site/zoom.ts` wraps the reader's camera in `.ps-zoomed` (spec §2 prefix rule) with one transform (translate + scale); keys and Fit ease over `--t-move`, wheel / pinch / drag are instant.
2. Bounds are computed, not measured: the reader passes `shown()`, the fitted spread (or the page on a narrow box); the pan keeps the box's middle inside it.
3. Capture listeners on `.ps-rd-area`, registered before the reader's: a zoomed press or a second finger is the zoom's, so a click turns nothing. Plain wheel pans while zoomed (D10.11).
4. Zoomed: bar and foot opacity 0 + `inert`; Play stops.
5. Esc: full screen, zoom, the book; other reader keys fit first. No zoom on the end card or in All pages.
6. Scenarios set `ReaderStart.zoom`.

## Touch-set & Test Plan

| Path                                                               | Why               |
| ------------------------------------------------------------------ | ----------------- |
| `uikit/next/src/shelf/site/zoom.ts`                                | new               |
| `uikit/next/src/shelf/site/reader.ts`                              | hooks, keys       |
| `uikit/next/src/shelf/site/reader.css`                             | bar, zoomed state |
| `uikit/next/src/shelf/site/reading.ts`                             | `start.zoom`      |
| `uikit/next/src/shelf/scenarios/site-lightbox/05-zoomed.tsx`       | RD05              |
| `uikit/next/src/shelf/scenarios/site-lightbox/14-phone-zoomed.tsx` | RD14              |
| `e2e/kit-next-shelf-zoom.spec.ts`                                  | checks            |

- Reuse: existing kit tokens (`tokens.css`), no new ones; `paintProbe` `pixelsAt`.
- e2e: RD05 / RD14 boxes (measure.json, ±0.5), paint, Fit, Ctrl wheel, keys, 102 % return, pan limit, pinch, Esc order, Play, refusals.
