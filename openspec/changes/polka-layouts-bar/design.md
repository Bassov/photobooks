## Decisions

1. `useLayoutsBar(spreadId)` → `{ row, shuffle } | null`: list = `layoutsThatSuit` of the spread's placed photos' `photoAspectClass` (no size → `square`); null with no photo or < 2 layouts. The file becomes `.tsx` (JSX tiles).
2. Row: the first three (the kit's "01"); a present layout further down takes the third place. Present = `spread.templateId`.
3. Tile click and Shuffle (`nextShuffle`) call one `takeLayout`: `applyLayout` (layoutCatalog), no history key, so one step each, named `Change the layout`. The change rule is core's, unchanged.
4. Dropped photos → toast `<n> photos left in the tray` (`say`); the table's status line shows pill statuses only.
5. Keys: `installLayoutCycleKeys()` + `setActiveSpreadId(spreadId)` while a spread is open; today's cycle kept.
6. `thumbs.ts`: rects (mm) / `getSpreadSizeMm`, clamped to 0–1; a single page passes `page`, picker `Layouts for this page`.
7. Seam `layouts/testing/layoutsTestApi.ts` (`__polkaLayouts.take`, test builds only): no listed layout drops photos, so Y5 has no UI path before P15c.
8. Door held back: kit `book/LayoutThumb` fails the app's strict typecheck (`data-force` under `exactOptionalPropertyTypes`) and `uikit/**` is off limits; the tile is composed as that part does from `ui/Toolbar` `LayoutThumb` + `Tooltip` (offset 14) through `kit.ts`. Kit parts carry their tokens; no new token. Skill `ui-review` before push.

## Touch-set & Test Plan

| Path                                                      |
| --------------------------------------------------------- |
| `src/polka/editor/layouts/useLayoutsBar.ts`               |
| `src/polka/editor/layouts/useLayoutsBar.tsx`              |
| `src/polka/editor/layouts/useLayoutsBar.test.tsx`         |
| `src/polka/editor/layouts/thumbs.ts`                      |
| `src/polka/editor/layouts/thumbs.test.ts`                 |
| `src/polka/editor/layouts/testing/layoutsTestApi.ts`      |
| `src/polka/editor/layouts/testing/layoutsTestApi.test.ts` |
| `src/polka/editor/slots/Spread.tsx`                       |
| `src/polka/editor/spread/SpreadHost.tsx`                  |
| `src/polka/editor/spread/SpreadHost.test.tsx`             |
| `e2e/polka-layouts-bar.spec.ts`                           |

Tests: unit per file above; e2e Y1, Y2, Y5, Y6 at 1440 × 900 and 1024 × 768.
