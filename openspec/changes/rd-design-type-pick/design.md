## Decisions

1. The click count comes from the table's `mousedown` `detail` (pointer events count none): `pointerdown` marks a press
   on the words, its `mousedown` with `detail ≥ 2` calls `onText` again with the count.
2. A drag: `pointerdown` on the words takes `setPointerCapture` on the table (frames passed over get no
   `pointerenter`); `useTyping.picking` folds into `hover = null`. Window `pointermove` until `pointerup`, as `useDrag`.
3. Word and paragraph are pure (`typing.ts` `wordAt`, `paragraphAt`, `indexAt`); the DOM read is `letterAt`. A Title's
   paragraph is its whole text (its Enters stand for the frame's breaks, rd-design-2 Spec 7).
4. Ctrl A C X V: pure `clipped` and a module-level `kept.words`; keys by `code`. No CSS, no new tokens: ground and
   caret are D28's.

## Touch-set & Test Plan

| File                                                     | Why                                        |
| -------------------------------------------------------- | ------------------------------------------ |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx`  | capture, click count                       |
| `uikit/next/src/design/TextFrame/caretAt.ts`             | `letterAt`, `placeAt`                      |
| `uikit/next/src/design/demo/typing.ts`                   | Shift Home/End, `clipped`, word, paragraph |
| `uikit/next/src/design/demo/typing.test.ts`              | unit                                       |
| `uikit/next/src/design/demo/useTyping.ts`                | pointer picks, Ctrl keys                   |
| `uikit/next/src/design/demo/DesignDemo.tsx`              | hover null while picking                   |
| `uikit/next/src/masters/MasterSurface/MasterSurface.tsx` | hover null while picking                   |
| `uikit/next/src/design/demo/FramePanel.tsx`              | `Insert` over a pick                       |
| `e2e/kit-next-design-type-pick.spec.ts`                  | §3 D29 list                                |
| `docs/roadmap/P5/rd-design-type-pick.md`                 | item scope                                 |

- Tests: `typing.test.ts`; the new e2e (ground pixels, grounds = `Range` rects, no marquee, no hover outline).
