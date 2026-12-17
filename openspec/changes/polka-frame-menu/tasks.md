## Implementation

- [x] 1. `design/menu/menuState.ts` (+ test): kind and state from the picked frames. (`menuState.test.ts`)
- [x] 2. `design/menu/commands.ts` (+ test): each row's command. (`commands.test.ts`)
- [x] 3. `design/menu/MenuHost.tsx` + `design/slots/Menu.tsx` (+ test): right click, `Shift F10`, menu key, close.
      (`MenuHost.test.tsx`)
- [x] 4. `src/polka/kitDesign.ts`, `scripts/check-polka-tree.mjs` (+ tests): the `FrameMenu` door lines; `knip.json`
      `unlisted` line for the kit part's `react-aria` import.
- [x] 5. `src/polka/shortcuts/rows.ts` (+ test): the rows now answered leave `NO_KEY` (`rows.test.tsx` probes;
      `e2e/polka-shortcuts.spec.ts` `KEPT`).
- [x] 6. `e2e/polka-design-menu.spec.ts`: M1–M6 (7 tests, green).

## Manual test scenarios

1. `?ui=polka&testLibrary`, a spread, `Design`, right click a photo frame → the menu at the pointer; `Fit photo to
frame`; right click again → the row reads `Fill frame`.
2. Pick a frame, `Shift F10` → the menu at its lower left corner, the first row focused; Esc closes it, the frame
   stays picked.

N/A for `pnpm agent manual-qa`: it waits for `editor-shell`, which `?ui=polka` never mounts; both scenarios are run
by `e2e/polka-design-menu.spec.ts` (M1, M2, M6).
