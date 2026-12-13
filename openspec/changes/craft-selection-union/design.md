## Decisions

1. `editorSelection.ts`: `none | frames{frames} | cover | endpaper{side} | book` in one `createFlagStore` with kind-aware equality. `set` replaces any kind; `clearEditorSelection(kinds)` clears only a listed current kind.
2. `subscribeEditorSlice(select, l)` fires only on a slice change; `useEditorSelection(select)` = `useSyncExternalStore` with a selector snapshot. `frameSelection.ts` keeps derived state only (cached single source, `sourceWasFilled`, asset sync); its listener set goes.
3. Views keep their exports; `setCoverSelected(false)` keeps the old cascade (cover / endpaper / book), frames stay.
4. `Inspector.tsx`: one union subscription replaces four; deferred `frameSource` stays; one `switch (kind)` after the Masters check. No new tokens / UI.
5. `skip_specs: true` (internal refactor).

## Touch-set & Test Plan

| File                                  |
| ------------------------------------- |
| `src/editor/editorSelection.ts`       |
| `src/editor/coverSelection.ts`        |
| `src/editor/endpaperSelection.ts`     |
| `src/editor/bookSettingsSelection.ts` |
| `src/editor/frameSelection.ts`        |
| `src/editor/Inspector.tsx`            |
| `src/editor/editorSelection.test.tsx` |
| `src/editor/bookLookUi2.test.tsx`     |
| `e2e/selection-union.spec.ts`         |

- Reuse: `createFlagStore`, `paintProbe.ts`.
- Unit: 5×5 order matrix; slice subscription fires only on its slice.
- e2e: frame selected → book title → no handle paint, `book-settings` visible; frame click returns Photo.
