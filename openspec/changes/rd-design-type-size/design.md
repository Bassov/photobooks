## Decisions

1. `DesignTable` takes `typing?: string | null` (the typed-in frame's id) and sets `data-typing-on` on the table. In
   `down`, while typing and before the tool branch: a handle's hit → `onGrab({ handle })`; a press on the typed-in
   frame → nothing (no move, no marquee, typing goes on). Everything else keeps today's path.
2. `DesignSurface` marks the typed-in `.pk-design-frame` with `data-typing`; CSS gives it `cursor: text` and an
   `::after` 2 screen px out (`calc(-2 * var(--pk-px))`) so the 2 px line is the text too. The tools' crosshair rule
   leaves out `.pk-handle-hit` and `[data-typing]` while `[data-typing-on]` (`:not()` list).
3. Callers (`DesignDemo`, `MasterSurface`) pass `onGrab` while typing that forwards `{ handle }` grabs only to
   `drag.grab`; presses stay with `typing.press`. `useDrag` is unchanged.
4. `useTyping({ held })`: its key listener returns at once while a handle is held (`drag.held !== null`), so no key
   types and Esc reaches `useDrag` without ending typing. `MasterSurface` calls `useDrag` before `useTyping`.

## Touch-set & Test Plan

| Path                                                     |
| -------------------------------------------------------- |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx`  |
| `uikit/next/src/design/DesignSurface/DesignSurface.css`  |
| `uikit/next/src/design/demo/useTyping.ts`                |
| `uikit/next/src/design/demo/DesignDemo.tsx`              |
| `uikit/next/src/masters/MasterSurface/MasterSurface.tsx` |
| `e2e/kit-next-design-type-size.spec.ts`                  |

- Reuse: `useDrag.grab`, `pressedHandle`, `pressedFrame`, helpers of `e2e/kit-next-design-text.spec.ts` (copied, the
  spec files import none of each other).
- Tests: e2e only (kit demo; no unit tests exist for these hooks): Spec §3 D26 rows, cursor via `elementFromPoint` +
  computed `cursor`. `--pk-px` is the kit's screen-px token; skill `ui-review` applies.
