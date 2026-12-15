## Decisions

1. `state/mode.ts`: `setMode` keeps the view (spread stays, whole book stays, w4 §2); back to Arrange narrows
   `pickedFrame` to a photo frame (`pickBoxes`) or lets go; `resetMode` on leaving the editor.
2. Design only on a spread: `EditorScreen` renders `slots/Design` in place of `TableArea` + slot, frame mode
   `design`, `TrayLine` tray. Book, cover, endpaper: the bar reads Design over the wave 2 slots.
3. `DesignHost`: kit `DesignTable` around `TableArea` (P09b camera); `Layers` over `Paper` at `spreadBox`;
   `selected` = `pickedFrame` until P23a. Props `spreadId`, `band`, `bar`, `over`.
4. `DesignBar`: `SpreadBar mode="design"` in `ToggleButtonGroupContext` over `editorToolStore` (`hand` never set);
   P12 pager; `ZoomItem`; V/F/T keys; views over `gridView`/`guidesView`/`rulersView`, seeded once a session.
5. `design/state/{held,typing,crop}.ts`: `@public` store APIs read by `DesignHost`.
6. No new tokens: kit parts carry them; `ui-review` on the bar and table.

## Touch-set & Test Plan

| Path                                                  |
| ----------------------------------------------------- |
| `src/polka/editor/state/mode.ts`                      |
| `src/polka/editor/slots/Design.tsx`                   |
| `src/polka/editor/design/DesignHost.tsx`              |
| `src/polka/editor/design/DesignBar.tsx`               |
| `src/polka/editor/design/designView.ts`               |
| `src/polka/editor/design/state/held.ts`               |
| `src/polka/editor/design/state/typing.ts`             |
| `src/polka/editor/design/state/crop.ts`               |
| `src/polka/editor/design/slots/Select.tsx`            |
| `src/polka/editor/design/slots/Menu.tsx`              |
| `src/polka/editor/design/slots/Grid.tsx`              |
| `src/polka/editor/design/slots/Guides.tsx`            |
| `src/polka/editor/design/slots/Typing.tsx`            |
| `src/polka/editor/design/slots/Crop.tsx`              |
| `src/polka/editor/design/slots/TrayLine.tsx`          |
| `src/polka/editor/design/slots/MasterItems.tsx`       |
| `src/polka/editor/EditorScreen.tsx`                   |
| `src/polka/editor/frame/Bar.tsx`                      |
| `src/polka/editor/frame/barModel.ts`                  |
| `src/polka/editor/frame/barModel.test.ts`             |
| `src/polka/kitDesign.ts`                              |
| `scripts/check-polka-tree.mjs`                        |
| `uikit/src/design/types.ts`                           |
| `uikit/src/design/demo/useDrag.ts`                    |
| `uikit/src/design/demo/useGuides.ts`                  |
| `uikit/src/design/demo/useTurn.ts`                    |
| `uikit/src/design/demo/useTyping.ts`                  |
| `uikit/src/design/DesignSurface/DesignTable.tsx`      |
| `uikit/src/design/DesignSurface/Layers.tsx`           |
| `e2e/polka-design-surface.spec.ts`                    |
| `src/polka/editor/state/mode.test.ts`                 |
| `src/polka/editor/design/designView.test.ts`          |
| `src/polka/editor/design/state/stores.test.ts`        |
| `src/polka/editor/slots/Design.test.tsx`              |
| `src/polka/kitDesign.test.ts`                         |
| `src/polka/editor/design/slots/slots.test.ts`         |
| `src/polka/editor/design/EditorScreenDesign.test.tsx` |
| `e2e/polka-editor-bar.spec.ts`                        |

- Gate config: `check-polka-tree.mjs`, two `DESIGN_MODULES` lines (brief's widened lane).
- Unit beside each `.ts`; `slots/Design.test.tsx`. e2e: Musts (1)–(3) by rects / `elementsFromPoint`.
