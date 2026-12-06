## Decisions

1. `site/shelf.ts` ports Studio `app.js` (row form only), numbers unchanged. `mountShelf` builds the markup into a `.ps-app` grid in `.pk-site` and returns `{ sel, select, destroy }`. Strip/pile (H3) and reading (H4) are named seams.
2. The box rule: layout reads `clientWidth` / `offsetTop`, and a pointer is scaled to root pixels, so the scaled kit card matches full view. `@container pk-site` and `cqw`. Keys are heard on `.ps-app`. No address is written.
3. Rules are `.pk-site .ps-…` (H1's check). The tokens come from `styles/tokens.css`, and the Studio's raw colours are kept.
4. `Site.tsx` is lazy, and `books` is a set name, so the eager scenario glob does not pull the engine or the manifest.
5. `rd-shelf.ts` lists the spec names that have a file and is built once one exists.
6. `Book3D` is CSS 3D with no decode or encode, so there is no worker.

## Touch-set & Test Plan

| Path                                                           | Why   |
| -------------------------------------------------------------- | ----- |
| `uikit/next/src/shelf/site/shelf.ts`                           | 1, 2  |
| `uikit/next/src/shelf/site/shelf.css`                          | 2, 3  |
| `uikit/next/src/shelf/Site/Site.tsx`                           | 4     |
| `uikit/next/src/shelf/Site/SiteMount.tsx`                      | 4     |
| `uikit/next/src/shelf/scenarios/personal-site/01-eight.tsx`    | SH01  |
| `uikit/next/src/shelf/scenarios/personal-site/03-three.tsx`    | SH03  |
| `uikit/next/src/shelf/scenarios/personal-site/04-six.tsx`      | SH04  |
| `uikit/next/src/shelf/scenarios/personal-site/05-twelve.tsx`   | SH05  |
| `uikit/next/src/shelf/scenarios/personal-site/15-keyboard.tsx` | SH15  |
| `uikit/next/src/shelf/scenarios/personal-site/16-link.tsx`     | SH16  |
| `uikit/next/src/shelf/scenarios/personal-site/20-loading.tsx`  | SH20  |
| `uikit/next/src/shelf/scenarios/personal-site/21-credits.tsx`  | SH21  |
| `uikit/next/src/pages/rd-shelf.ts`                             | 5     |
| `e2e/kit-next-shelf-row.spec.ts`                               | tests |
| `docs/roadmap/P5/rd-shelf-row.md`                              | item  |

- Tests: e2e only (kit, no unit target). SH01 within ±0.5 px of `measure.json`. Pixel checks for the books, the SH15 ring and the SH20 paper. Also the 3/6/12 fit, click / ← → / Enter, credits + Escape, and no class leak. Then `ui-review`.
