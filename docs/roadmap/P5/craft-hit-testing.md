# craft-hit-testing

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item craft-hit-testing
Status: done

## Scope

Craft review step 10 (comments 4 and 10). Gestures read frame state back from the DOM (`data-filled`, `data-kind`, `data-crop-active`) although the book store and the crop/interaction-mode stores hold it.

- [x] One typed hit-test module (`src/editor/editorHit.ts`, beside `interactionMode.ts`): pointer target → tagged hit (`crop`, `pan`, `handle`, `frame{spreadId, frameId, own, filled, text}`, `paper`, `pasteboard`, `chrome`). Ids come from the target (event delegation); `filled` / `text` from the book store; `pan` from `isSpaceHeld()`; `crop` from `getCropTarget()`.
- [x] Move the starters onto it: `frameGesture` `onDown`, `galleryDrop` `installEditorKeys` (Delete on a focused frame), `cropGesture` pointerdown and wheel. Attributes stay for CSS and tests; no gesture logic reads them.
- Out: `frameHandleGesture` (reads only `data-handle` / ids, delegation), `FitCropSection` and `EditorTopBar` (no DOM state read in their pointer path), `frameClipboard` site-preview check and `cropGesture` `activeFrameElement` (element lookup), listed in the PR body as follow-ups.
- **Browser check:** an empty frame moves by its body; a filled frame keeps the photo drag; Delete on a focused filled frame unplaces it; a crop drag pans the photo and a press outside ends crop; Space-drag pans the pasteboard.

## Done when

- DOM state read-backs in gesture logic (`git grep -n "data-filled\|data-kind\|data-panning" src`, non-test, non-CSS): 3 before, 0 after; before/after in the PR body.
- Unit tests: hit per kind (filled / empty / text frame, parent item, handle, paper, pasteboard, chrome, pan, crop); stale attributes lose to the store.
- e2e: existing frame move/resize, crop, gallery drop and pan specs stay green; frame-budget gates as in CI.
- ≤ 6 product source files besides tests.
