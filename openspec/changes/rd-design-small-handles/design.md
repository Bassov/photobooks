## Decisions

1. `handleSet` ports Studio `kit.js` as is, typed: 48 long, 47.99 short.
2. `Handles` mode = `set ?? handleSet(screen).mode`; a handle and its hit share one place; hit 15 × 15 in `Handles.css`. No new tokens: the existing `--surface` / `--ink` rules stay.
3. `useDrag` keeps the mode a handle press began with until release; `DesignDemo` → `DesignSurface` pass it to `Handles` (spec 4.1's call path).
4. FH16 keeps frame id `small`; the move-size spec changes only the scenario name.

## Touch-set & Test Plan

| File                                                                         | Why        |
| ---------------------------------------------------------------------------- | ---------- |
| `uikit/next/src/design/demo/selection.ts`                                    | sets       |
| `uikit/next/src/design/Handles/Handles.tsx`                                  | `set`      |
| `uikit/next/src/design/Handles/Handles.css`                                  | hit        |
| `uikit/next/src/design/demo/useDrag.ts`                                      | hold       |
| `uikit/next/src/design/demo/DesignDemo.tsx`                                  | pass       |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx`                      | pass       |
| `uikit/next/src/design/scenarios/frame-selection-handles/01-select.ts`       | nn 16      |
| `uikit/next/src/design/scenarios/frame-selection-handles/16-small-frames.ts` | FH16, FH17 |
| `uikit/next/src/pages/rd-design.ts`                                          | notes      |
| `e2e/kit-next-design-small-frames.spec.ts`                                   | checks     |
| `e2e/kit-next-design-select.spec.ts`                                         | block goes |
| `e2e/kit-next-design-move-size.spec.ts`                                      | name       |

- Reuse: `HANDLES`, `place`, select-spec helpers, `pixelsAt`.
- Tests: e2e only (no kit unit runner). Empty FH16, happy FH17, interact = zoom and the sizing drag; paint of a handle. Skill `ui-review` applies.
