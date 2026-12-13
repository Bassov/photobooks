# craft-keymap-table

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item craft-keymap-table
Status: done

## Scope

Craft review step 9, part b (comment 13). Part a (#1107) built one interaction-mode store and moved Space and the tool / chrome keys onto it. The other key installers still repeat their own "typing / dialog / mode" checks.

- [x] One keymap table (`src/editor/editorKeymap.ts`, beside `interactionMode.ts`): entries with chords (key match), named gate rules (`typing-off`, `suspended-off`, `crop-off`, `layer-off`) and a handler. One window keydown listener serves the table.
- [x] Move `installEditorGridKeys`, `installEditorRotateKeys`, `installLayoutCycleKeys`, `frameArrange` `installArrangeKeys` and `installEditorHistoryShortcut` onto the table. Rules that really differ stay distinct named rules. Behaviour changes only where the copies disagreed by accident, each named in the PR body.
- [x] A unit test lists the table and fails when two entries claim the same key in the same mode.
- Out: gesture starters (`frameHandleGesture`, `cropGesture`, `FitCropSection`, `EditorTopBar`, `galleryDrop`). `installEditorSaveShortcut` (capture phase, gated on library open) and `frameClipboard` (Ctrl+V flag, canvas target) stay as they are because of the 6-file cap, and are listed in the PR body as a follow-up.
- **Browser check:** Shift+R and Ctrl+' typed into a Book settings text box paint no rulers and leave the grid off. Off the box, Shift+R paints the rulers.

## Done when

- Key installers with their own gate code: count before/after in the PR body (`git grep`), ≤ 2 left (gestures excluded).
- Unit tests: each named gate rule per mode (typing, dialog/suspended, crop, idle, layer); duplicate-key test.
- e2e: existing shortcut specs for grid, rotate, undo/redo, save and arrange keys stay green. A shortcut typed into a text box does not fire (checked by paint).
- `pnpm test:e2e:changed:quiet` green; ≤ 6 product source files besides tests.
