## Implementation

- [ ] 1. `text/textModel.ts`: template ↔ part characters, the spread's text frames, caret helpers (+ test).
- [ ] 2. `text/useTextTool.ts`: Text tool click/drag, Enter, double click, caret by click, press outside (+ test).
- [ ] 3. `text/TypingField.tsx`: the unseen field, one coalesce key per stay, Esc (+ test).
- [ ] 4. `text/TypingLayer.tsx` + `.css`: kit marks over the engine's words, the `+` (+ test).
- [ ] 5. `slots/Typing.tsx`: mounts them; focus into the panel, spread left, frame gone end typing (+ test).
- [ ] 6. `e2e/polka-design-text.spec.ts`: X1–X3, ways in/out, Text tool.

## Manual test scenarios

1. `?ui=polka&testLibrary`, open a spread, Design; `T`, click the paper: a 60 × 14 mm frame with the caret; type: words show.
2. Esc: the frame stays selected; Ctrl Z takes the words back in one step.
3. Double click the words: the caret stands where clicked.
