## Implementation

- [x] 1. `interactionMode.ts`: Space store, one listener set, `interactionMode` / `mayRunEditorShortcut`, unit tests (`src/editor/interactionMode.test.ts`).
- [x] 2. Pasteboard camera reads the store; blur drops the arm and an in-flight Space pan (`cameraGesture.test.tsx` "drops a held Space pan when the window loses focus").
- [x] 3. `EditorFrame` + chrome keys: `data-panning` from the store; chrome keys no longer track Space (`installEditorChromeKeys.test.ts`).
- [x] 4. Tool keys and `frameGesture` read the store; their Space listeners and the `[data-panning]` query go (`installEditorToolKeys.test.ts`, `frameGesture.test.ts`).
- [x] 5. e2e: Space + drag pans the spread; Space typed in a text box does not pan (`e2e/design-r2-toolbar-kitset.spec.ts`).

## Manual test scenarios

1. Hold Space over the pasteboard and drag: the spread moves; release: the Select tool cursor returns.
2. Type a space in a Book settings text box, then drag on the pasteboard: the spread does not move.

- problem (harness): both scenarios blocked at the welcome screen (header intercepts the `start-session` click); covered by e2e `design-r2-toolbar-kitset.spec.ts` "Space + drag pans from the Select tool; Select stays active" and "Space typed in a text box does not pan the spread" (green in `test:e2e:changed:quiet`).
