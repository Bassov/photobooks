## Decisions

1. New `TextFrame` on the paper measures itself after layout and shows the `+` only when text is left out.
   `DesignSurface` gets `typing: { id, caret } | null`: the typed frame has no `Handles`; the `+` stands beside the
   corner handle only when the frame shows the `line` set, else at rest (rd-masters-1 4.5). Kit tokens reused
   unchanged (`--ink`, `--ink-2`, `--surface`, `--font-book`, `--font-mono`).
2. `demo/useTyping.ts` (pure edits in `demo/typing.ts`): a capture keydown on the spread consumes what it types and
   Esc; Enter or a double click starts it. While typing `DesignDemo` passes no `turn` and no `onGrab`; a press
   elsewhere only ends typing.
3. Text tool: `DesignTable` hands its press to `onDraw`; `useDraw` gains `onClick`; `clickedTextBox` (`typing.ts`)
   places 60 × 14 mm inside the page. A Body frame (`DesignFrame.textStyle`), selected, typed in; tool back to Select.

## Touch-set & Test Plan

| Path                                                            |
| --------------------------------------------------------------- |
| `uikit/next/src/design/TextFrame/TextFrame.tsx`                 |
| `uikit/next/src/design/TextFrame/TextFrame.css`                 |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx`         |
| `uikit/next/src/design/DesignSurface/DesignSurface.css`         |
| `uikit/next/src/design/demo/DesignDemo.tsx`                     |
| `uikit/next/src/design/demo/state.ts`                           |
| `uikit/next/src/design/demo/spreads.ts`                         |
| `uikit/next/src/design/demo/useDraw.ts`                         |
| `uikit/next/src/design/demo/typing.ts`                          |
| `uikit/next/src/design/demo/useTyping.ts`                       |
| `uikit/next/src/design/scenarios/text-frames/01-text-frames.ts` |
| `uikit/next/src/pages/rd-design.ts`                             |
| `e2e/kit-next-design-text.spec.ts`                              |
| `e2e/kit-next-index.spec.ts`                                    |

- Tests: e2e `kit-next-design-text.spec.ts` (empty, happy, interact; caret and `+` by paint); `ui-review` before push.
