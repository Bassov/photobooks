## Decisions

1. Crop is an optional `crop` field on `none` and `frames` (not its own kind): a double-click drops the selection and crops (`none`), the Inspector's Crop toggle keeps the selected frame (`frames`). `frames` may carry a crop only when it holds exactly the crop frame. `setCropSelection` enters / ends it; ending keeps the frame selection.
2. `setEditorSelection` keeps the crop only when the new selection is the crop frame alone; every other kind replaces it. `clearEditorSelection` keeps the crop (clearing frames never ended crop mode).
3. `cropMode.ts` keeps its API (`getCropTarget`, `getCropTargetKey`, `subscribeCropMode`, `enterCropMode`, `exitCropMode`, book-change auto exit) as a view.
4. Gallery multi-asset list stays a separate store: it coexists with the cover / endpaper / Book settings / crop picks today and is exclusive only with frames (already synced both ways); folding it in would make picking the cover drop the filmstrip selection.
5. Inspector: crop read from the union selector it already has; Masters tab + picked parent read as one snapshot (`readMastersPick`). Raw `useSyncExternalStore` before the panel memo: 6 → 4.
6. Masters context: follow-up item (needs `leftPanelTabStore`, `frameSelection`, `bookSettingsSelection`, `MasterSection` beyond the 6-file cap).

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
