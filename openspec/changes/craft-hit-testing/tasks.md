## Implementation

- [x] 1. `src/editor/editorHit.ts`: `EditorHit`, `FrameTarget`, `editorHit`, `frameAt`, `hitFrame`, `hitSpread`; unit tests per kind (`src/editor/editorHit.test.ts`).
- [x] 2. `frameGesture` `onDown` reads pan / crop / frame / handle / filled / text from the hit (`frameGesture.test.ts` filled cases from the store).
- [x] 3. `galleryDrop` `installEditorKeys` Delete reads the focused frame via `frameAt` (`galleryDrop.keys.test.ts`).
- [x] 4. `cropGesture` pointerdown and wheel read the crop frame from the hit (`cropGesture.test.ts`).

## Manual test scenarios

1. Select tool: drag an empty frame by its body → it moves; drag a filled frame → photo drag, no move.
2. Focus a filled frame, Delete → photo unplaced; empty selected frame, Delete → frame removed.
3. Double-click a filled frame → crop; drag inside pans the photo; click the paper → crop ends.
4. Hold Space and drag over a frame → the pasteboard pans, the frame stays.

manual-qa: problem (harness) — all four blocked at the welcome screen (`start-session` click intercepted by the welcome header), known harness issue. Covered instead by e2e run locally: `free-frames`, `frame-resize-esc`, `arrange-lock` (1), `drag-swap`, `drag-place` (2, filled frame drag), `direct-crop` (3), `design-r2-toolbar-kitset` Space pan (4), `text-frames`: 45/45 pass (one LoAF gate in `arrange-lock` failed under load ~30, passed alone); unit `galleryDrop.keys.test.ts` (2).
