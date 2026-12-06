## Decisions

1. Line-by-line TypeScript port of the Studio's `engine.js` (the item's ranges) and `book3d.js` / `.css`; numbers, poses, springs unchanged.
2. Box, not window: `siteRoot(el)` adds `.pk-site` (`container: pk-site / size`) plus a ResizeObserver; `fixed` → `absolute`, `vh/vw` → `cqh/cqw`; camera perspective kept on the stage. Main thread only places DOM; photos are pre-sized WebP, no decode work.
3. Classes `ps-` / `is-*`, every rule under `.pk-site`; scenarios collected by `import.meta.glob` from `shelf/scenarios/<slug>/`, so H2–H10 add files only. Hidden screen `shelf-parts` holds `shelf-book`.
4. Tokens: reads existing `--ink*`, `--font-book|ui|mono` from `uikit/next/src/styles/tokens.css`; book variables (`--board`, `--cloth`, …) are set by `book3d.ts`; no tokens added.

## Touch-set & Test Plan

| File                                                      | Why       |
| --------------------------------------------------------- | --------- |
| `uikit/next/src/shelf/site/engine.ts`                     | port      |
| `uikit/next/src/shelf/site/engine.css`                    | port      |
| `uikit/next/src/shelf/site/book3d.ts`                     | port      |
| `uikit/next/src/shelf/site/book3d.css`                    | port      |
| `uikit/next/src/shelf/site/brand.ts`                      | constants |
| `uikit/next/src/shelf/site/root.ts`                       | box       |
| `uikit/next/src/shelf/site/site.css`                      | box       |
| `uikit/next/src/shelf/demo/books.ts`                      | sets      |
| `uikit/next/src/shelf/demo/manifest.ts`                   | photos    |
| `uikit/next/src/shelf/demo/manifestTypes.ts`              | photos    |
| `uikit/next/src/shelf/demo/PoseStage.tsx`                 | demo      |
| `uikit/next/src/shelf/demo/Poses.tsx`                     | demo      |
| `uikit/next/src/shelf/scenarios/index.tsx`                | glob      |
| `uikit/next/src/shelf/scenarios/shelf-book/01-facing.tsx` | scenario  |
| `uikit/next/src/shelf/scenarios/shelf-book/02-spine.tsx`  | scenario  |
| `uikit/next/src/shelf/scenarios/shelf-book/03-ajar.tsx`   | scenario  |
| `uikit/next/src/pages/rd-shelf.ts`                        | pages     |
| `uikit/next/public/shelf/CREDITS.md`                      | credits   |
| `docs/roadmap.md`                                         | item line |
| `docs/roadmap/P5/rd-shelf-book.md`                        | item      |
| `e2e/kit-next-shelf-book.spec.ts`                         | e2e       |

- Reuse: kit `KitFeature`/`KitDemo`, `e2e/fixtures/paintProbe.ts`.
- Tests (e2e; no `src/`): Ruby box vs `measure.json` ±0.5 px; poses; cover paint; prefix leaks.
