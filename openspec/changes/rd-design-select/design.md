## Decisions

1. A layer `.pk-design-over` over the paper but outside `.pk-spread` (its `overflow: hidden` would clip lines and handles): one transparent box per spread frame (`data-frame`) takes press and hover; master items get none.
2. `FrameOutline` and `Handles` sit in the layer, sized with `--pk-px` (1 px / zoom): screen pixels at any zoom. Tokens: `--ink` lines and rings, `--surface` handle fill (kit `styles/tokens.css`).
3. Hit squares come from the frame's screen size via pure `handleHits(w, h)` (`demo/selection.ts`), so the e2e checks the DOM against it.
4. State in `demo/useSelection.ts`: frames (arrow-moved, kept on the spread), selection, hover. Several selected: 2 px each, no handles.
5. Keys on `window` only when focus is the body or inside the Design table (bar buttons keep their arrows).
6. `ui-review` on the kit demo before push.

## Touch-set & Test Plan

| File                                                                   | Why          |
| ---------------------------------------------------------------------- | ------------ |
| `uikit/next/src/design/FrameOutline/FrameOutline.tsx`                  | new          |
| `uikit/next/src/design/FrameOutline/FrameOutline.css`                  | new          |
| `uikit/next/src/design/Handles/Handles.tsx`                            | new          |
| `uikit/next/src/design/Handles/Handles.css`                            | new          |
| `uikit/next/src/design/demo/selection.ts`                              | pure rules   |
| `uikit/next/src/design/demo/useSelection.ts`                           | state, keys  |
| `uikit/next/src/design/demo/place.ts`                                  | shared % box |
| `uikit/next/src/design/demo/state.ts`                                  | start fields |
| `uikit/next/src/design/demo/DesignDemo.tsx`                            | wiring       |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx`                | layer        |
| `uikit/next/src/design/DesignSurface/DesignSurface.css`                | layer        |
| `uikit/next/src/design/scenarios/frame-selection-handles/01-select.ts` | scenarios    |
| `e2e/kit-next-design-select.spec.ts`                                   | checks       |

- Reuse: `Slot`, `useTableCamera`, `paintProbe` `pixelsAt`.
- Tests: e2e only (no kit unit tests): boxes, colours, interactions, small-frame hits, paint once.
