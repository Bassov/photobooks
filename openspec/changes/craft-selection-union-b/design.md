## Decisions

1. Crop is an optional `crop` field on `none` (double-click drops the selection) and on `frames` holding only the crop frame (Inspector Crop toggle). `setCropSelection` enters / ends it; ending keeps the frame.
2. `setEditorSelection` keeps the crop only for the crop frame alone; `clearEditorSelection` keeps it (clearing frames never ended crop). `cropMode.ts` keeps its API as a view.
3. Gallery list stays separate: it coexists with cover / endpaper / Book settings / crop and is already exclusive with frames.
4. Inspector reads crop from its union selector and Masters tab + pick as one snapshot: 6 → 4 raw subscriptions.

## Touch-set & Test Plan

| File                                         |
| -------------------------------------------- |
| `src/editor/editorSelection.ts`              |
| `src/editor/cropMode.ts`                     |
| `src/editor/Inspector.tsx`                   |
| `src/editor/EndpaperRow.tsx`                 |
| `src/editor/placedJump.ts`                   |
| `src/editor/EditorTopBar.tsx`                |
| `src/editor/editorSelection.test.tsx`        |
| `src/editor/Inspector.test.tsx`              |
| `e2e/selection-union.spec.ts`                |
| `docs/roadmap/P5/craft-selection-union-b.md` |
| `docs/roadmap/P5/craft-selection-masters.md` |
| `docs/roadmap.md`                            |

- Unit: 6×6 order matrix incl. crop; crop stays only on its own frame; crop listeners hear only crop changes. Inspector stale-crop case set through the union (no module mock).
- e2e: crop open → Book settings by keyboard → crop chip out of hit stack and pixels; Enter again keeps it gone.
