## Decisions

1. `demo/snap.ts`: one catch per axis (`SnapState { lines, gaps }`, `Caught` upright or lying). `guide` ranks first; upright guides join the X targets, lying guides are the only Y targets; both need `Snap` and `Guides`.
2. Equal gaps: on X only, on a move only, when nothing caught on X. Numbers (60 px label room, 8 px offsets) live in code comments and the e2e.
3. Stills: `DesignStart.caught` takes `t` / `b` / `c`; new `DesignStart.gaps`. GR05 runs with `Grid` off: a 5 mm gap beside grid frames always lands on a column edge, which wins.
4. Tokens: the existing magenta `--m` and `--pk-px` / `--pk-zoom`; none new. The demo viewport is fixed (no page scroll); skill `ui-review` before push.

## Touch-set & Test Plan

| File                                                                       | Why                            |
| -------------------------------------------------------------------------- | ------------------------------ |
| `uikit/next/src/design/demo/snap.ts`                                       | axes, guides, lying line, gaps |
| `uikit/next/src/design/demo/useDrag.ts`                                    | Y catch, gaps                  |
| `uikit/next/src/design/demo/state.ts`                                      | `gaps` still                   |
| `uikit/next/src/design/demo/DesignDemo.tsx`                                | guides in                      |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx`                    | draw by axis                   |
| `uikit/next/src/design/SnapLine/SnapLine.tsx`                              | lying                          |
| `uikit/next/src/design/SnapLine/SnapLine.css`                              | lying                          |
| `uikit/next/src/design/SnapLabel/SnapLabel.tsx`                            | `side`                         |
| `uikit/next/src/design/SnapLabel/SnapLabel.css`                            | `side`                         |
| `uikit/next/src/design/GapMeasure/GapMeasure.tsx`                          | new                            |
| `uikit/next/src/design/GapMeasure/GapMeasure.css`                          | new                            |
| `uikit/next/src/design/scenarios/layout-grids-render-snap/05-snap-more.ts` | GR04, GR05                     |
| `e2e/kit-next-design-snap-more.spec.ts`                                    | new                            |

Tests: e2e only (no kit unit lane): GR04/GR05 stills by box and paint, live drags into the guide and the gaps, `Guides` off catches nothing.
