## Decisions

1. `createFlagStore<T>(initial: T, equals = Object.is)` in `src/editor/flagStore.ts` returns closures `{ subscribe, get, set, reset }` (no `this`). `set` skips an equal value, as all five modules do today.
2. `reset()` is `set(initial)`: restores the initial value and notifies whenever it changes, identical to today's `resetNoPhotosFoundHint`.
3. Exports keep their names and signatures (`export const subscribeGuidesVisible = guides.subscribe`, toggles as functions); callers and tests untouched.
4. `gridView`: two stores; `subscribeGridVisible` subscribes to both and `subscribeSnapOn` delegates to it, keeping today's shared listener set.
5. `snapHint`: one `{ hint, spreadId }` store with a pair equality.

## Touch-set & Test Plan

| File                             | Change                       |
| -------------------------------- | ---------------------------- |
| `src/editor/flagStore.ts`        | new helper                   |
| `src/editor/flagStore.test.ts`   | helper unit test             |
| `src/editor/guidesView.ts`       | onto helper                  |
| `src/editor/rulersView.ts`       | onto helper                  |
| `src/editor/gridView.ts`         | two stores, shared subscribe |
| `src/editor/snapHint.ts`         | pair store                   |
| `src/editor/emptyGalleryHint.ts` | `reset` = store reset        |

- Tests: new `flagStore.test.ts` (subscribe/unsubscribe, set notifies, equal set silent, custom equals, reset notifies and restores initial). Existing module tests and guides/rulers/layout-grids/empty-hints e2e stay unchanged and green.
