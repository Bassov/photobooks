## Decisions

1. `site/map.ts` draws only (ticks, frame, years, name; `frame` / `hand` / `over`); shelf.ts owns pointer, keys and row. CSS ports `.sk-map*` per spec §2, kit tokens only (`--ink`, `--ink-3`, `--paper`, `--font-mono`, `--t-state`), no raw colours.
2. Wide: the map takes H6's `.ps-map-slot` place (same 22 px); frame = `whole` of `_shelf-row.js` from `geo.row`.
3. Strip: the map in a 36 px band under `.ps-rack` while the strip scrolls; a pointer on the band selects through `select`.
4. Drag maps ticks to books through the row's places (`pin = { x }`); the hand is kept.
5. Keys / ARIA per spec 4.3 on the map element.
6. Tablet: pile when `n ≤ 8`, else strip.
7. The strip makes only spines within `SEEN` of the box.
8. `ShelfStart` (in `shelf.ts`) gains `place` and `over` for SH08.

## Touch-set & Test Plan

| Path                                                                 | Why        |
| -------------------------------------------------------------------- | ---------- |
| `uikit/next/src/shelf/site/map.ts`                                   | map        |
| `uikit/next/src/shelf/site/map.css`                                  | map rules  |
| `uikit/next/src/shelf/site/shelf.ts`                                 | wiring     |
| `uikit/next/src/shelf/site/shelf.css`                                | slot, rack |
| `uikit/next/src/shelf/scenarios/personal-site/06-thirty.tsx`         | note       |
| `uikit/next/src/shelf/scenarios/personal-site/07-hundred.tsx`        | note       |
| `uikit/next/src/shelf/scenarios/personal-site/08-hundred-along.tsx`  | SH08       |
| `uikit/next/src/shelf/scenarios/personal-site/11-phone-hundred.tsx`  | SH11       |
| `uikit/next/src/shelf/scenarios/personal-site/14-tablet-hundred.tsx` | SH14       |
| `uikit/next/src/shelf/scenarios/shelf-limit/03-tablet-nine.tsx`      | 9 books    |
| `e2e/kit-next-shelf-map.spec.ts`                                     | e2e        |
| `e2e/kit-next-shelf-long-row.spec.ts`                                | slot pin   |

Reuse: `row.ts`, `select`, `keepInView`, `paintProbe`. Tests: e2e (empty, happy, interact, one paint probe); skill `ui-review` before push.
