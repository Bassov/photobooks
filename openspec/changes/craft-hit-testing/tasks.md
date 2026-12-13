## Implementation

- [ ] 1. `src/editor/editorHit.ts`: `EditorHit`, `FrameTarget`, `editorHit`, `frameAt`, `hitFrame`, `hitSpread`; unit tests per kind.
- [ ] 2. `frameGesture` `onDown` reads pan / crop / frame / handle / filled / text from the hit.
- [ ] 3. `galleryDrop` `installEditorKeys` Delete reads the focused frame via `frameAt`; unit tests for filled and empty.
- [ ] 4. `cropGesture` pointerdown and wheel read the crop frame from the hit.

## Manual test scenarios

1. Select tool: drag an empty frame by its body → it moves; drag a filled frame → photo drag, no move.
2. Focus a filled frame, Delete → photo unplaced; empty selected frame, Delete → frame removed.
3. Double-click a filled frame → crop; drag inside pans the photo; click the paper → crop ends.
4. Hold Space and drag over a frame → the pasteboard pans, the frame stays.
