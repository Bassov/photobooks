## Decisions

1. `FrameMenu` = a standalone `FloatingPopover` anchored to a point, around F8 `Menu standing width={214}` with
   `disabledKeys`. F8 `Menu` untouched; its tokens only (`--r-float`, `--ink-2`, `--ink-3`, `--hair`, `--font-code`),
   no new tokens.
2. Rows are data (`FrameMenu/rows.ts`), copied from `_design.js` `MENUS` and `08`. Off: `Paste` (nothing copied
   before D15); `Cut` and `Delete` when all selected are locked; order rows at the end of their way. A locked empty or
   text frame keeps its own rows with the locked rule (D10.11).
3. The stack moves into `DesignDemo` (`demo/order.ts`); `FramePanel` takes it controlled; the surface paints frames
   in stack order.
4. `useMenu`: right click on a frame (selected first) at the pointer; `Shift F10` / menu key at the selection's lower
   left; the paper opens nothing; Esc / outside press close, focus back to the table. `Lock` = `lockToggled`, `Edit
text` = `typing.edit`; the rest no-ops.

## Touch-set & Test Plan

| Path                                                            |
| --------------------------------------------------------------- |
| `uikit/next/src/design/FrameMenu/FrameMenu.tsx`                 |
| `uikit/next/src/design/FrameMenu/FrameMenu.css`                 |
| `uikit/next/src/design/FrameMenu/rows.ts`                       |
| `uikit/next/src/design/demo/order.ts`                           |
| `uikit/next/src/design/demo/useMenu.ts`                         |
| `uikit/next/src/design/demo/state.ts`                           |
| `uikit/next/src/design/demo/DesignDemo.tsx`                     |
| `uikit/next/src/design/demo/FramePanel.tsx`                     |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx`         |
| `uikit/next/src/design/scenarios/frame-context-menu/01-menu.ts` |
| `uikit/next/src/pages/rd-design.ts`                             |
| `e2e/kit-next-design-menu.spec.ts`                              |
| `e2e/kit-next-index.spec.ts`                                    |
| `e2e/kit-next-pages.spec.ts`                                    |
| `e2e/kit-next-design-select.spec.ts`                            |

- Tests: e2e only (no kit-next unit lane): empty (no menu at rest, paper right click), happy (FM01–FM06 boxes,
  heights, styles), interact (off row inert + paint, `Shift F10`, order row, Esc). Index pins 5 → 6, 37 → 38.
  Skill `ui-review` before push.
