## Decisions

1. `MenuHost` listens for `contextmenu` on `.pk-design-table` (kit `pressedFrame`; Select tool; picks the frame
   if unpicked) and for `Shift F10` / `ContextMenu` (frames picked, nothing held, typed or cropped: the picked
   boxes' lower left corner). No `DesignHost` edit.
2. `menuState.ts` (pure): kind and state from the picked frames, `layerOf`, locks, `fit`, the clipboard mirror.
3. `commands.ts`: clipboard, order, lock, delete rows call P23c's key functions, so a row and its key behave the
   same; photo rows go to `placePhoto`, `unplace`, `setFit`, `cropIn`, `startTyping`; a locked frame's photo rows
   say `sayLocked`'s sentence.
4. A row closes the menu, then runs; focus returns to the table.
5. No new token or primitive: kit `FrameMenu` (`Menu`, `FloatingPopover`, its 8 px window padding).

## Touch-set & Test Plan

| Path                                             | Why                                           |
| ------------------------------------------------ | --------------------------------------------- |
| `src/polka/editor/design/slots/Menu.tsx`         | slot                                          |
| `src/polka/editor/design/menu/MenuHost.tsx`      | open, place, close                            |
| `src/polka/editor/design/menu/MenuHost.test.tsx` |                                               |
| `src/polka/editor/design/menu/menuState.ts`      | kind, state                                   |
| `src/polka/editor/design/menu/menuState.test.ts` |                                               |
| `src/polka/editor/design/menu/commands.ts`       | commands                                      |
| `src/polka/editor/design/menu/commands.test.ts`  |                                               |
| `src/polka/kitDesign.ts`                         | `FrameMenu` door lines                        |
| `src/polka/kitDesign.test.ts`                    |                                               |
| `scripts/check-polka-tree.mjs`                   | `DESIGN_MODULES` +2, same allow list          |
| `scripts/check-polka-tree.test.mjs`              |                                               |
| `src/polka/shortcuts/rows.ts`                    | answered rows leave `NO_KEY`                  |
| `src/polka/shortcuts/rows.test.tsx`              | a probe per row                               |
| `e2e/polka-design-menu.spec.ts`                  | M1–M6 against kit stills                      |
| `src/polka/shortcuts/sheet.test.tsx`             | `Inspector` is shown now                      |
| `e2e/polka-shortcuts.spec.ts`                    | `KEPT` rows pin                               |
| `knip.json`                                      | `unlisted` for `FrameMenu.tsx` (`react-aria`) |
| `docs/roadmap/P5/polka-frame-menu.md`            | item                                          |
