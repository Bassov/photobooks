## Decisions

1. The strip's overlays portal (`UNSAFE_PortalProvider`) into `.pk-demo-layer` at the strip's top left, so strip
   CSS widens the select's list to 212 without editing `ui/Select` (off limits).
2. Hit areas 36: a centred 36-tall `::after` per control; the select's sits on its positioned root (the button
   clips). Phone `UI kit` is a React Aria `Link` drawn as `pk-iconbtn` 28 with the kit's `Tooltip`.
3. Form: `formOf(width)` of the page root via `ResizeObserver` (as rd-settings); `DemoPage` writes `data-form`.
4. Line: a note for `NOTE_MS` after its `n`, then `standingAt(place)`; under 720 visually hidden, still a status.
   Cut: pointer over a cut line opens the `Tooltip` after 300 ms by `triggerRef`; no tab stop.
5. `backToPolka()` in `session.ts`: select → Books; Finish → book, sheet open.

## Touch-set & Test Plan

| Path                                        |
| ------------------------------------------- |
| `uikit/next/src/demo/Strip/DemoStrip.tsx`   |
| `uikit/next/src/demo/Strip/DemoStrip.css`   |
| `uikit/next/src/demo/Strip/PlaceSelect.tsx` |
| `uikit/next/src/demo/Strip/StripLine.tsx`   |
| `uikit/next/src/demo/Strip/StripMore.tsx`   |
| `uikit/next/src/demo/Strip/form.ts`         |
| `uikit/next/src/demo/Strip/form.test.ts`    |
| `uikit/next/src/demo/DemoPage.tsx`          |
| `uikit/next/src/demo/DemoPage.css`          |
| `uikit/next/src/demo/say.ts`                |
| `uikit/next/src/demo/say.test.ts`           |
| `uikit/next/src/demo/session.ts`            |
| `uikit/next/src/demo/session.test.ts`       |
| `uikit/next/src/kit/App.tsx`                |
| `uikit/next/src/kit/title.ts`               |
| `e2e/kit-next-demo-strip.spec.ts`           |

- Unit: `formOf` edges, `standingAt`, `backToPolka`. e2e: Done when (empty / happy / interact); skill `ui-review`.
