## Decisions

1. The six-frame start is built, not drawn: `ARRANGED_7_8` = `designOf(FOCUS, FOCUS_IDS, HERO_GRID)` (the book's
   hero-grid layout Arrange shows) plus the Title at `TITLE_BOX`; guides on 06's left (424 mm) and top (18 mm).
2. `DesignStart.arranged` opts a scenario into it (`startSpread`); every other scenario keeps the book's spread 3.
   `more78.ts` and `withMore` go; the stack (`LAYERS_7_8`) is filtered to the frames that stand.
3. Spare tray photo: 90 (88 and 89 stand on the arranged spread). GR04 catches the upright guide (the lying one would
   carry the empty frame across the Title). The only start overlap: `Pasted on the same spread` (a paste offset).

## Touch-set & Test Plan

| Path                                                                    |
| ----------------------------------------------------------------------- |
| `uikit/src/design/demo/spreads.ts`                                      |
| `uikit/src/design/demo/state.ts`                                        |
| `uikit/src/design/demo/DesignDemo.tsx`                                  |
| `uikit/src/design/demo/InspectorDemo.tsx`                               |
| `uikit/src/design/demo/fill.ts`                                         |
| `uikit/src/design/demo/more78.ts`                                       |
| `uikit/src/design/scenarios.ts`                                         |
| `uikit/src/design/scenarios/frame-context-menu/01-menu.ts`              |
| `uikit/src/design/scenarios/frame-context-menu/02-clipboard.ts`         |
| `uikit/src/design/scenarios/frame-selection-handles/04-move-size.ts`    |
| `uikit/src/design/scenarios/frame-selection-handles/05-lock-turn.ts`    |
| `uikit/src/design/scenarios/frame-selection-handles/07-draw-copy.ts`    |
| `uikit/src/design/scenarios/frame-selection-handles/09-several.ts`      |
| `uikit/src/design/scenarios/frame-selection-handles/16-small-frames.ts` |
| `uikit/src/design/scenarios/frame-selection-handles/20-small-group.ts`  |
| `uikit/src/design/scenarios/inspector/03-photo-states.ts`               |
| `uikit/src/design/scenarios/inspector/08-styles-on-page.ts`             |
| `uikit/src/design/scenarios/inspector/10-locked-several.ts`             |
| `uikit/src/design/scenarios/layout-grids-render-snap/01-grid-on.ts`     |
| `uikit/src/design/scenarios/layout-grids-render-snap/04-move-size.ts`   |
| `uikit/src/design/scenarios/layout-grids-render-snap/05-snap-more.ts`   |
| `uikit/src/design/scenarios/photos-in-design/01-photos.ts`              |
| `uikit/src/design/scenarios/photos-in-design/06-fill.ts`                |
| `uikit/src/design/scenarios/text-frames/01-text-frames.ts`              |
| `uikit/src/design/scenarios/text-frames/02-text-inspector.ts`           |
| `e2e/kit-next-design-sample-spread.spec.ts`                             |
| `e2e/kit-next-design-clipboard.spec.ts`                                 |
| `e2e/kit-next-design-crop.spec.ts`                                      |
| `e2e/kit-next-design-fill-layouts.spec.ts`                              |
| `e2e/kit-next-design-inspector-frame.spec.ts`                           |
| `e2e/kit-next-design-inspector-several.spec.ts`                         |
| `e2e/kit-next-design-menu.spec.ts`                                      |
| `e2e/kit-next-design-move-size.spec.ts`                                 |
| `e2e/kit-next-design-photo-states.spec.ts`                              |
| `e2e/kit-next-design-photos.spec.ts`                                    |
| `e2e/kit-next-design-r66-panel.spec.ts`                                 |
| `e2e/kit-next-design-select.spec.ts`                                    |
| `e2e/kit-next-design-several.spec.ts`                                   |
| `e2e/kit-next-design-snap-more.spec.ts`                                 |
| `e2e/kit-next-design-styles.spec.ts`                                    |
| `e2e/kit-next-design-text-inspector.spec.ts`                            |
| `e2e/kit-next-design-turn-page.spec.ts`                                 |
| `e2e/kit-next-design-type-size.spec.ts`                                 |
| `e2e/kit-next-design-view.spec.ts`                                      |

- UI: N/A, no new primitives; sample start state only. Reuse: `HERO_GRID`, `TITLE_BOX`, `designOf`.
- Tests: one 93-scenario walk (red on main); pins moved with the geometry, titles kept.
