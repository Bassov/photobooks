## Implementation

- [x] 1. Add `src/render/spreadViewSelector.ts`; `SpreadView.tsx` and the 11 editor files use it (no inline `[data-testid="spread-view"]` left outside tests). Evidence: commit 870630b5; `git grep -n '"spread-view"' -- src ':!*.test.*'` → 0.
- [x] 2. Widen `isTypingTarget` (select, contenteditable host, extra non-typing input types) with unit cases. Evidence: `src/editor/isTypingTarget.test.ts`.
- [x] 3. `galleryDrop.ts`, `usePasteboardCamera.ts`, `EditorTopBar.tsx`, `frameClipboard.ts`, `cropGesture.ts` use the shared predicate. Evidence: commit 870630b5; caller unit tests unchanged and green (check:fast).

## Manual test scenarios

N/A (no UI change; keyboard guards are covered by caller unit tests and e2e `drag-swap` / `frame-copy-paste` / `cycle-layouts`, 18 functional tests green locally).
