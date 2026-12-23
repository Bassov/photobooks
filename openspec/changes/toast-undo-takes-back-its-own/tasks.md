## Implementation

- [x] 1. Repeat the item's steps on main: the deleted toast stays after Ctrl Z (`e2e/polka-toast-undo.spec.ts` fails at `toHaveCount(0)` with `src/` of `origin/main`).
- [x] 2. `bookStore`: `newestStep`, `subscribeNewestStep`, `undoStepIfNewest` (`src/editor/bookStore.history.test.ts`).
- [x] 3. `say({ undoStep: true })`: Undo bound to its step; the toast leaves once the step is not the newest (`src/polka/editor/state/toasts.test.ts`).
- [x] 4. Every `undo: undoBook` caller in `src/polka` and the old editor's spread-deleted toast go through it (`src/polka/editor/masters/useApplyMaster.test.ts`, `src/polka/editor/state/toasts.test.ts`).
- [x] 5. e2e: move, delete, Ctrl Z, the toast gone by paint; move, delete, the toast's Undo keeps the move (`e2e/polka-toast-undo.spec.ts`).

## Manual test scenarios

1. Library "My books", folder "Trip": in the whole book, Pages 10–11 Alt ↓, Del, Ctrl Z: the "Spread deleted" toast goes; the order keeps 12–13 before 10–11.
2. Same, but press the toast's Undo instead of Ctrl Z: the spread is back, the move stays.

manual-qa (`pnpm agent manual-qa`): problem — blocked at the welcome gate (the welcome header intercepts the `start-session` click), so neither scenario was reached:

- 1: expected editor-shell visible / observed missing
- 2: expected pass / observed locator.click: Timeout 30000ms exceeded

Both scenarios are driven by `e2e/polka-toast-undo.spec.ts` instead: 2 passed with the fix; with `src/` of main the Ctrl Z case fails at `toHaveCount(0)`.
