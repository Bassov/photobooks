## Decisions

1. `MoreMenu` = F8 `MenuTrigger` + `IconButton` + `Menu`; placement `bottom end`, 8 px offset (Menu has no offset prop: `FloatingPopover` with `offset={8}` holding a `standing` `Menu`, as `BookTile` does), width 188. The open button's `--tint-on` is `IconButton`'s `[aria-expanded]` rule.
2. Width rules: CSS container queries on `editor` (spec §2) for what only paints (size button's pages, `Saved`, the back word, Preview in the bar). What React renders differently (the menu's Preview row, the narrow tooltips) reads the bar's own width through a `ResizeObserver` hook (`useFrameNarrow`: `<1100`, `<900`), the same breakpoints.
3. `SavingWord` gets `data-state`, `SizeButton` a `tip` prop, `BackButton` a `short` prop (tooltip with its word): props only, no new look.
4. A10 / A11: a scenario `Demo` (`TopBar/WindowScenario`) holds `FrameDemo` in a 1024 × 768 / 880 × 768 box centred on `--table`; A12: `BarStart.menuOpen`.

## Touch-set & Test Plan

| Path                                                                      |
| ------------------------------------------------------------------------- |
| `uikit/next/src/frame/MoreMenu/MoreMenu.tsx`                              |
| `uikit/next/src/frame/MoreMenu/MoreMenu.css`                              |
| `uikit/next/src/frame/TopBar/TopBar.tsx`                                  |
| `uikit/next/src/frame/TopBar/TopBar.css`                                  |
| `uikit/next/src/frame/TopBar/useFrameNarrow.ts`                           |
| `uikit/next/src/frame/TopBar/WindowScenario.tsx`                          |
| `uikit/next/src/frame/TopBar/WindowScenario.css`                          |
| `uikit/next/src/frame/TopBar/barDemo.ts`                                  |
| `uikit/next/src/frame/demo/state.ts`                                      |
| `uikit/next/src/frame/SavingWord/SavingWord.tsx`                          |
| `uikit/next/src/frame/SizeButton/SizeButton.tsx`                          |
| `uikit/next/src/frame/BackButton/BackButton.tsx`                          |
| `uikit/next/src/frame/scenarios/editor-chrome-toolbar/10-window-1024.tsx` |
| `uikit/next/src/frame/scenarios/editor-chrome-toolbar/11-window-880.tsx`  |
| `uikit/next/src/frame/scenarios/editor-chrome-toolbar/12-more-menu.tsx`   |
| `e2e/kit-next-frame-menu-narrow.spec.ts`                                  |
| `e2e/kit-next-frame-shell.spec.ts`                                        |

- Reuse: F8 `Menu`, `FloatingPopover`, `IconButton`, `Tooltip`.
- Tests (e2e, kit): happy — menu box/rows/tint (A12); interact — opened by pointer in A01, Preview row at 880; narrow numbers, cut title + no overlap by paint, field width at 1024. Scroll inside: F8's own check. Skill `ui-review`.
