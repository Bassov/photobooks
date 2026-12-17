## Decisions

1. An unseen `<textarea>` holds the stay's text (live parts as kit `partChar`s); IME, clipboard, Ctrl Z in it stay the browser's. Each input lands by `editText` under one coalesce key per stay: one undo step.
2. The engine paints the words; kit `TextMarks` measures `.spread-frame-body` (caret, pick, hidden lines), kit `TextOver` draws the `+`. Tokens: kit `--ink` (docs/design.md) for the caret; `ui-review` on the stills.
3. Ways in/out are native capture listeners on `.pk-design-table`: DesignHost wires no `onDraw`/`onText`; `usePress.ts`, `SelectLayer.tsx`, DesignHost stay untouched. Missing lines (`handled`, Enter/T shortcut row) go in the PR body.
4. A Text tool click adds 60 × 14 mm (kit `clickedTextBox`), as does a drag under 10 × 4.5 mm. No heavy work: main thread.

## Touch-set & Test Plan

| File                                                | Why          |
| --------------------------------------------------- | ------------ |
| `src/polka/editor/design/slots/Typing.tsx`          | slot         |
| `src/polka/editor/design/slots/Typing.test.tsx`     | unit         |
| `src/polka/editor/design/slots/slots.test.ts`       | stand-in row |
| `src/polka/editor/design/text/TypingField.tsx`      | field        |
| `src/polka/editor/design/text/TypingField.test.tsx` | unit         |
| `src/polka/editor/design/text/TypingLayer.tsx`      | marks        |
| `src/polka/editor/design/text/TypingLayer.css`      | caret ink    |
| `src/polka/editor/design/text/TypingLayer.test.tsx` | unit         |
| `src/polka/editor/design/text/textModel.ts`         | model        |
| `src/polka/editor/design/text/textModel.test.ts`    | unit         |
| `src/polka/editor/design/text/useTextTool.ts`       | ways in/out  |
| `src/polka/editor/design/text/useTextTool.test.ts`  | unit         |
| `e2e/polka-design-text.spec.ts`                     | X1–X3        |

- Reuse: `kitDesign`, `addTextFrame`, `editText`, `state/typing`, `choose`.
- e2e: X1 stills vs kit; X2 faces, Cyrillic, caret at glyph edge (Fit, zoomed); X3 one step, Ctrl Z in/out; ways in/out; Text tool.
