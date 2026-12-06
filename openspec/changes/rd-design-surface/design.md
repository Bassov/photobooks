## Decisions

1. The surface is rd-frame's `Table` content at 100 %: 1224 × 459, whole pixels (Studio `FINE_W` 1056 reads 86 %); insets 20 / 42 / 94 / 42 give Fit 1056 × 396 at 42, 223. `frame/Table/**` untouched.
2. Screen-pixel chrome: `DesignSurface` sets `--pk-zoom` from `useTableCamera()`; grid lines, dashed outline, empty-frame words and tags divide by it. Book content scales in `cqw`.
3. Paper: rd-book's exported `Slot` and `.pk-spread` look, composed with `GridUnder` and master items under the frames; `uikit/next/src/book/**` untouched (existing exports suffice).
4. Tag 11.1 px from its item, centred on its middle line; `changed`: ink, ring ink 60 % (rd-masters §7 D1).
5. Scenarios glob as rd-book; `DesignDemo` = `EditorFrame` + `TopBar` + `Table` + `SpreadBar`; `Grid` toggles `GridUnder`.
6. Manifest keeps four features (index pin holds, `kit-next-index` untouched); §5 names; `built = hasScenarios(slug)`.

Tokens: the kit's own (`uikit/next/src/styles/tokens.css`: `--c`, `--ink*`, `--surface`, `--font-mono`), the source per `docs/design.md`.

## Touch-set & Test Plan

| Path                                                                     | Why            |
| ------------------------------------------------------------------------ | -------------- |
| `uikit/next/src/design/demo/spreads.ts`                                  | sample spreads |
| `uikit/next/src/design/demo/state.ts`                                    | start state    |
| `uikit/next/src/design/demo/DesignDemo.tsx`                              | frame wiring   |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx`                  | surface        |
| `uikit/next/src/design/DesignSurface/DesignSurface.css`                  | look           |
| `uikit/next/src/design/GridUnder/GridUnder.tsx`                          | grid           |
| `uikit/next/src/design/GridUnder/GridUnder.css`                          | grid look      |
| `uikit/next/src/design/MasterItem/MasterItem.tsx`                        | item + tag     |
| `uikit/next/src/design/MasterItem/MasterItem.css`                        | item look      |
| `uikit/next/src/design/scenarios.ts`                                     | glob           |
| `uikit/next/src/design/scenarios/layout-grids-render-snap/01-grid-on.ts` | GR01           |
| `uikit/next/src/pages/rd-design.ts`                                      | manifest       |
| `e2e/kit-next-design-surface.spec.ts`                                    | D1 checks      |

- e2e: §6 D1 boxes and colours, `Grid` off, empty frame, paint once. No unit tests (kit data).
