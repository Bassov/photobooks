## Implementation

- [ ] 1. Add `src/render/spreadViewSelector.ts`; `SpreadView.tsx` and the 11 editor files use it (no inline `[data-testid="spread-view"]` left outside tests).
- [ ] 2. Widen `isTypingTarget` (select, contenteditable host, extra non-typing input types) with unit cases.
- [ ] 3. `galleryDrop.ts`, `usePasteboardCamera.ts`, `EditorTopBar.tsx`, `frameClipboard.ts` use the shared predicate.

## Manual test scenarios

N/A (no UI change; keyboard guards are covered by caller unit tests and e2e `drag-swap` / `frame-copy-paste`).
