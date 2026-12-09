## Decisions

1. `typing.ts`: `Typing.from?`; `typed(text, { caret, from }, key, shift)` returns `{ text, caret, from? }`. Pure, unit-tested.
2. `caretAt.ts` (DOM, main thread: a few `Range` reads per click, not heavy work): every text index scored by its gap's
   rect, nearest line then nearest x; under the last shown line → the text's end. A part is one index.
3. `pickRows.ts`: Spec rd-design-2-1 1.2 as written; box px, two decimals.
4. `TextFrame` computes rows in `PaperText`'s `onMeasure` (watch gets `from`); `PaperText` gets `after`, `data-pick`, and
   `data-text-id` on its root so the table finds a frame's box.
5. `DesignTable`: a press on the typed-in frame calls `onText(id, x, y, table)`; a double click on it no longer calls
   `onEdit` (the press already put the caret). `useTyping.click` serves DesignDemo and MasterSurface.
6. UI: kit primitives `PaperText`, `.pk-text-frame-box`; the ground is the Spec's literal kit value in `TextFrame.css`
   (as its sibling `rgba(18, 19, 17, 0.18)`; no `src/` CSS). `ui-review` before push.

## Touch-set & Test Plan

| File                                                              |
| ----------------------------------------------------------------- |
| `uikit/next/src/design/demo/typing.ts`                            |
| `uikit/next/src/design/demo/typing.test.ts`                       |
| `uikit/next/src/design/demo/useTyping.ts`                         |
| `uikit/next/src/design/TextFrame/caretAt.ts`                      |
| `uikit/next/src/design/TextFrame/pickRows.ts`                     |
| `uikit/next/src/design/TextFrame/TextFrame.tsx`                   |
| `uikit/next/src/design/TextFrame/TextFrame.css`                   |
| `uikit/next/src/book/SpreadPaper/PaperText.tsx`                   |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx`           |
| `uikit/next/src/design/demo/DesignDemo.tsx`                       |
| `uikit/next/src/masters/MasterSurface/MasterSurface.tsx`          |
| `uikit/next/src/design/scenarios/text-frames/01-text-frames.ts`   |
| `uikit/next/src/masters/scenarios/parent-spreads/04-item-edit.ts` |
| `e2e/kit-next-design-type-caret.spec.ts`                          |

- Tests: unit `typing.test.ts`; e2e empty / happy / interact per rd-design-2-1 §3 D28, ground paint by pixels.
