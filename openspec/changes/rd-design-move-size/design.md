## Decisions

1. Pure geometry in `design/demo/`: `drag.ts` (move, size, minimum, Shift) and `snap.ts` (targets, catch, the still); ranking and labels per the roadmap item. The snapped shift is added to the pointer's delta, so the frame lands on the line.
2. `useDrag` beside `useSelection` (which hands out `setFrames`): window listeners under an `AbortController`; the paper's rect read once per press (no zoom plumbing); Esc in capture with `preventDefault`, so D3's Esc keeps the selection.
3. A scenario's caught picture comes from `caughtAt` and stays until the first press, like D3's hover still.
4. Tokens: the kit's `uikit/next` ones (`--m`, `--on-ink`, `--font-mono`, `--pk-px`); no new tokens.

## Touch-set & Test Plan

| File                                                                       | Why                 |
| -------------------------------------------------------------------------- | ------------------- |
| `uikit/next/src/design/demo/drag.ts`                                       | geometry            |
| `uikit/next/src/design/demo/snap.ts`                                       | snap                |
| `uikit/next/src/design/demo/useDrag.ts`                                    | gesture             |
| `uikit/next/src/design/demo/useSelection.ts`                               | `setFrames`         |
| `uikit/next/src/design/demo/state.ts`                                      | start fields        |
| `uikit/next/src/design/demo/DesignDemo.tsx`                                | wiring              |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx`                    | grab, draw          |
| `uikit/next/src/design/Handles/Handles.tsx`                                | comment             |
| `uikit/next/src/design/FrameOutline/FrameOutline.css`                      | open edge as a clip |
| `uikit/next/src/design/SnapLine/SnapLine.tsx`                              | new                 |
| `uikit/next/src/design/SnapLine/SnapLine.css`                              | new                 |
| `uikit/next/src/design/SnapLabel/SnapLabel.tsx`                            | new                 |
| `uikit/next/src/design/SnapLabel/SnapLabel.css`                            | new                 |
| `uikit/next/src/design/scenarios/frame-selection-handles/04-move-size.ts`  | FH03, FH04          |
| `uikit/next/src/design/scenarios/layout-grids-render-snap/04-move-size.ts` | GR03, GR06          |
| `uikit/next/src/pages/rd-design.ts`                                        | Keys note           |
| `e2e/kit-next-design-move-size.spec.ts`                                    | §6 D4               |

Tests (e2e; the kit has no unit lane): happy: drag moves, each handle sizes; interact: mid-drag `column 3`; empty: Snap off. Skill `ui-review` before push.
