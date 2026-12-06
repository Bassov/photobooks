## Decisions

1. Panel state lives in `InspectorDemo` (above surface and panel), so the typed grid and `None` reach `DesignSurface` through a derived `spread` (grid, master, items); `demo/state.ts` and `spreads.ts` stay untouched.
2. Pure reducers in a new `demo/spreadPanel.ts` (start, `withGrid`, `withSource`, `withSame`, `withMaster`, `clampGrid`, `differs`) with the panel's own sample numbers (master A, book grid, pages 7–8's custom grid, `06`'s two changes).
3. Scenario starts carry the panel part as `InspectorStart extends DesignStart` (`panel.master: null` for GS03), assignable to `DesignStart` without editing it.
4. Read fields: `NumberField isReadOnly` plus Inspector.css `[data-read]` look (`--ink-2`, `--hair`); no `ui/**` edit. Reset button and swatches are React Aria `Button` / `ToggleButtonGroup` in Inspector.css (IconButton has no 22 size; no swatch exists in `book/`).
5. Clamp on commit (as FrameSection): no `minValue`/`maxValue`, Shift ↑ ↓ by 10.

## Touch-set & Test Plan

| File                                                                        | Why            |
| --------------------------------------------------------------------------- | -------------- |
| `uikit/next/src/design/Inspector/MasterSection.tsx`                         | new            |
| `uikit/next/src/design/Inspector/GridSection.tsx`                           | new            |
| `uikit/next/src/design/Inspector/BackgroundSection.tsx`                     | new            |
| `uikit/next/src/design/Inspector/Inspector.css`                             | section styles |
| `uikit/next/src/design/demo/spreadPanel.ts`                                 | new, pure      |
| `uikit/next/src/design/demo/InspectorDemo.tsx`                              | Spread panel   |
| `uikit/next/src/design/scenarios/inspector/02-spread.ts`                    | IN02           |
| `uikit/next/src/design/scenarios/layout-grids-settings/01-grid-settings.ts` | GS01–GS04      |
| `e2e/kit-next-design-inspector-spread.spec.ts`                              | D12 checks     |
| `docs/roadmap/P5/rd-design-inspector-spread.md`                             | item           |

Tokens unchanged: `--ink-2`, `--hair`, `--surface`, `--edge`, `--tint`, `--t-state`. Reuse: `Section`, `Select`, `Button`, `Link`, `Segmented`, `NumberField`, `Switch`, `Tooltip`. Tests: e2e only (kit has no unit lane); paint probe on the read field's edge.
