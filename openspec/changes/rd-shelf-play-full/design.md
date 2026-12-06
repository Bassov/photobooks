## Decisions

1. `play.ts` and `fullscreen.ts` are imperative modules the reader builds, fed by callbacks (rest, end, next, the current tab).
2. Play runs on the page clock (`requestAnimationFrame`, `performance.now`), so tests drive it with `page.clock`. A scenario holds the line until the first real pointer move.
3. Full screen is requested only from a user press and only for the `.pk-site` root. Scenarios show the state without asking the browser.
4. One `Play` button moves between the bar and `.ps-rd-count` (the one-page form; `.ps-count` is the shelf's count already). Under 1180 px the four commands become icons. `Shelf` keeps its word.
5. `kit-next-shelf-reader.spec.ts`: only the lines H4 left to H8 change.

UI: the site's own tokens (`styles/tokens.css`: `--r-ctl`, `--t-state`, `--ease-out`, `--font-ui`, `--font-mono`, `--on-ink`), no new ones; skill `ui-review` before push.

## Touch-set & Test Plan

| Path                                                                   | Why         |
| ---------------------------------------------------------------------- | ----------- |
| `uikit/next/src/shelf/site/play.ts`                                    | Play        |
| `uikit/next/src/shelf/site/fullscreen.ts`                              | Full screen |
| `uikit/next/src/shelf/site/reader.ts`                                  | commands    |
| `uikit/next/src/shelf/site/reader.css`                                 | styles      |
| `uikit/next/src/shelf/site/reading.ts`                                 | start state |
| `uikit/next/src/shelf/scenarios/site-lightbox/01-spread.tsx`           | RD01        |
| `uikit/next/src/shelf/scenarios/site-lightbox/02-playing.tsx`          | RD02        |
| `uikit/next/src/shelf/scenarios/site-lightbox/03-full-screen.tsx`      | RD03        |
| `uikit/next/src/shelf/scenarios/site-lightbox/04-full-screen-rest.tsx` | RD04        |
| `uikit/next/src/shelf/scenarios/site-lightbox/10-no-full-screen.tsx`   | RD10        |
| `uikit/next/src/shelf/scenarios/site-lightbox/11-window-1024.tsx`      | RD11        |
| `uikit/next/src/shelf/scenarios/site-lightbox/12-phone.tsx`            | RD12        |
| `uikit/next/src/shelf/scenarios/site-lightbox/13-phone-playing.tsx`    | RD13        |
| `e2e/kit-next-shelf-play-full.spec.ts`                                 | new         |
| `e2e/kit-next-shelf-reader.spec.ts`                                    | H8 lines    |

Tests: e2e only (the kit has no unit lane). They cover RD01–RD04, RD10–RD13 at ±0.5 px, Play via `page.clock`, and one paint check at rest.
