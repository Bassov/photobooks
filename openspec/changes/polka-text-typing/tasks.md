## Implementation

- [x] 1. `text/textModel.ts`: template ↔ part characters, the spread's text frames, caret helpers (+ test). — `textModel.test.ts` (b7640e97)
- [x] 2. `text/useTextTool.ts`: Text tool click/drag, Enter, double click, caret by click, press outside (+ test). — `useTextTool.test.ts` (b7640e97, 45384020)
- [x] 3. `text/TypingField.tsx`: the unseen field, one coalesce key per stay, Esc (+ test). — `TypingField.test.tsx` (b7640e97, 45384020)
- [x] 4. `text/TypingLayer.tsx` + `.css`: kit marks over the engine's words, the `+` (+ test). — `TypingLayer.test.tsx` (b7640e97)
- [x] 5. `slots/Typing.tsx`: mounts them; focus into the panel, spread left, frame gone end typing (+ test). — `slots/Typing.test.tsx` (b7640e97, 45384020)
- [x] 6. `e2e/polka-design-text.spec.ts`: X1–X3, ways in/out, Text tool. — 5 tests green locally and in `test:e2e:changed:quiet`

## Manual test scenarios

1. `?ui=polka&testLibrary`, open a spread, Design; `T`, click the paper: a 60 × 14 mm frame with the caret; type: words show.
2. Esc: the frame stays selected; Ctrl Z takes the words back in one step.
3. Double click the words: the caret stands where clicked.

`pnpm agent manual-qa` (2026-12-17): problem ×3, the harness stops at the welcome screen (its `start-session`
click is intercepted) and never reaches the polka editor. Same harness limit as earlier polka items; the scenarios
are covered by `e2e/polka-design-text.spec.ts`:

- 1 → "the Text tool: a click makes a 60 × 14 mm frame typed in at once…" — OK (local + `test:e2e:changed:quiet`)
- 2 → "ways in and out…" (Esc keeps the selection) and "X3: a stay is one step…" — OK
- 3 → "ways in and out: double click at the clicked gap…" — OK
