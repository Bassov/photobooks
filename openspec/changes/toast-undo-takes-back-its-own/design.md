## Decisions

1. Cause: every toast's `Undo` was `undoBook`, "take back the newest step". After Ctrl Z the newest step is the one before, so the toast's button undid that.
2. A step's token is its pre-step snapshot in `History.past` (a new object per recorded step, the same while ops coalesce into it). `bookStore` exposes `newestStep()`, `subscribeNewestStep()` and `undoStepIfNewest(step)`; `setHistory` tells the listeners when the newest step becomes another one.
3. One place: `say({ …, undoStep: true })` in `polka/editor/state/toasts.ts` binds `Undo` to the newest step at the time of `say`, undoes only while it is still the newest, and closes the toast once it is not (undo, redo, a later step, an emptied history). No step → no button. `undo: () => void` stays for steps outside the book history (a template's Delete).
4. Every polka caller of `undo: undoBook` moves to `undoStep: true`; the old editor's `SpreadsPanel` delete toast binds its action through `undoStepIfNewest`.

## Touch-set & Test Plan

| File                                              | Why                                                              |
| ------------------------------------------------- | ---------------------------------------------------------------- |
| `src/editor/bookStore.ts`                         | newest-step token, listener, guarded undo                        |
| `src/polka/editor/state/toasts.ts`                | `undoStep` toasts, the watch                                     |
| `src/editor/SpreadsPanel.tsx`                     | old editor delete toast bound to its step                        |
| `src/polka/cover/BookSettingsHost.tsx`            | caller                                                           |
| `src/polka/cover/useCoverPhoto.ts`                | caller                                                           |
| `src/polka/cover/useEndpaperPhoto.ts`             | caller                                                           |
| `src/polka/editor/design/photo/fill.ts`           | caller                                                           |
| `src/polka/editor/design/select/keys.ts`          | caller                                                           |
| `src/polka/editor/layouts/useLayoutsBar.tsx`      | caller                                                           |
| `src/polka/editor/masters/SectionHost.tsx`        | caller                                                           |
| `src/polka/editor/masters/items/useGuideItem.ts`  | caller                                                           |
| `src/polka/editor/masters/items/useItemMenu.ts`   | caller                                                           |
| `src/polka/editor/masters/rowActions.ts`          | caller                                                           |
| `src/polka/editor/masters/useApplyMaster.ts`      | caller                                                           |
| `src/polka/editor/spread/placeOps.ts`             | caller                                                           |
| `src/polka/plan/spreadActions.ts`                 | caller                                                           |
| `src/polka/plan/useSpreadCarry.ts`                | caller                                                           |
| `src/polka/editor/state/toasts.test.ts`           | unit: own step, undone elsewhere, later step, coalesced, no step |
| `src/polka/editor/masters/useApplyMaster.test.ts` | a later step takes the master toast away                         |
| `src/editor/bookStore.history.test.ts`            | unit: newest-step token and guarded undo                         |
| `e2e/polka-toast-undo.spec.ts`                    | the item's steps; paint probe at the toast's box                 |

- Reuse: `History.past`, `ToastQueue.close`.
