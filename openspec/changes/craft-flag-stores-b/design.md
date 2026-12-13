## Decisions

1. Plain flags (`bookSettingsSelection`, `endpaperSelection`): `createFlagStore(initial)`; exports become `export const x = store.get/subscribe/set` as in #1077 `guidesView.ts`. Both skip equal values today, as the helper does.
2. `coverSelection`: store for the flag; `setCoverSelected` stays a function that first calls `setBookSettingsSelected(false)` and `setEndpaperSelected(null)` (unconditionally, as today), then `store.set(next)`.
3. `templatePreview`: `createFlagStore<TemplatePreview | null>(null, equals)` with `equals` comparing `spreadId` and `templateId` through optional chaining (null vs null equal, as today). `templatePreviewOn` reads `store.get()`.
4. `cropMode`: store of `(CropTarget & { assetId }) | null` with `equals` on spreadId / frameId / assetId (null vs null equal). `enterCropMode` keeps the unknown-frame guard then `set(...)`; `exitCropMode` is `set(null)`. Exports stay `export function` declarations because `cropGesture.test.ts` spies on the module namespace and `Inspector.test.tsx` partially mocks it. The import-time `subscribeBookStore` exit stays.
5. `galleryRemoveRequest`: store with `equals: () => false` so `request` (placed) and `confirm` notify every time, as today; `cancel` keeps its `!== null` guard. `removeNow` side effects unchanged.
6. No excluded module; no helper change needed.

## Touch-set & Test Plan

| `src/editor/bookSettingsSelection.ts` |
| `src/editor/endpaperSelection.ts` |
| `src/editor/coverSelection.ts` |
| `src/editor/cropMode.ts` |
| `src/editor/templatePreview.ts` |
| `src/editor/galleryRemoveRequest.ts` |
| `docs/roadmap/P5/craft-flag-stores-b.md` |
| `docs/roadmap.md` |

- Reuse: `createFlagStore` (`src/editor/flagStore.ts`).
- Tests: no test changes; existing unit tests (`bookSettingsSelection`, `coverSelection`, `cropMode`, `galleryRemoveRequest`, importers' tests) and e2e (`cover-editor`, `cover-stage-dots`, `design-inspector-book-cover`, `crop-in-frame`, `design-r2-layout-picker`, `preview-no-overlays`) are the lock-in.
