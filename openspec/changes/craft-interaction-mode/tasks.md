## Implementation

- [ ] 1. `interactionMode.ts`: Space store, one listener set, `interactionMode` / `mayRunEditorShortcut`, unit tests.
- [ ] 2. Pasteboard camera reads the store; blur drops the arm and an in-flight Space pan.
- [ ] 3. `EditorFrame` + chrome keys: `data-panning` from the store; chrome keys no longer track Space.
- [ ] 4. Tool keys and `frameGesture` read the store; their Space listeners and the `[data-panning]` query go.
- [ ] 5. e2e: Space + drag pans the spread; Space typed in the book title does not pan.

## Manual test scenarios

1. Hold Space over the pasteboard and drag: the spread moves; release: the Select tool cursor returns.
2. Type a space in the book title, then drag on the pasteboard: the spread does not move.
