## Decisions

1. `editorToolStore`: plain flag → `createFlagStore('select')`; exports are the store's members.
2. `filmstripWindow`: every `set` notifies today (even the same window) → `equals: () => false`. Its reset also drops every subscriber (pinned by its test); the helper cannot clear listeners, so reset swaps in a fresh store and the exports delegate to the current one.
3. `leftPanelTabStore`: two values, one listener set → two helper stores; `subscribeLeftPanelTab` subscribes the listener to both and returns one unsubscribe. `shownParentId` unchanged.
4. `editorGesture`: the nesting `depth` counter stays on top; `active` is a helper store set to `depth > 0`, so listeners still hear only a change.
5. `liveGeometry`: rAF coalescing (`pending`, `frameHandle`) stays on top; `current` is a helper store with `equals: () => false` (each flush notifies); `clearLiveGeometry` notifies only when non-null, as today.
6. `importProgressStore` excluded: its notify is deferred past filmstrip scroll-quiet by a timer, so the value changes before listeners hear it; the helper's `set` notifies synchronously, and its reset emits unconditionally.

## Touch-set & Test Plan

| Path                                     |
| ---------------------------------------- |
| `src/editor/filmstripWindow.ts`          |
| `src/editor/editorToolStore.ts`          |
| `src/editor/leftPanelTabStore.ts`        |
| `src/editor/editorGesture.ts`            |
| `src/editor/liveGeometry.ts`             |
| `docs/roadmap/P5/craft-flag-stores-c.md` |

- Reuse: `createFlagStore` (#1077).
- Tests: existing unit tests unchanged (`filmstripWindow`, `leftPanelTabStore`, `editorGesture`, `liveGeometry`, `installEditorToolKeys` and the callers' tests); no new test; existing editor e2e via changed-e2e.
