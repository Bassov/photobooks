## Implementation

- [x] 1. Repro e2e `e2e/unsaved-edits.spec.ts` (3 tests, all red on main).
- [x] 2. Capture-phase Ctrl/Cmd+S that flushes the text draft (`installEditorSaveShortcut.ts`, `textEditStore.ts` `flushTextEdit`).
- [x] 3. Leave save + leave copy + recovery on open (`projectSession.ts`, `session/leaveCopy.ts`, platform dep, `EditorTopBar.tsx`).
- [x] 4. Unit tests for flush, shortcut/leave listeners, leave copy, page-leave session paths.

## Manual test scenarios

1. Library book: Text tool, type, reload at once → the text is there and the indicator reaches saved.
2. Text box focused, Ctrl+S → no browser dialog, indicator saved.

- problem (harness): `pnpm agent manual-qa` blocked at welcome (header intercepts the start-session click); both scenarios are driven by `e2e/unsaved-edits.spec.ts` (3 passed locally) plus the reload specs (autosave, open-save, text-frames, book-titles, layout-picker-simplify, site-settings: 32 passed).
