## Implementation

- [x] 1. `FrameMenu/rows.ts` rows + `FrameMenu` (popover at a point, F8 `Menu` 214 wide, off rows disabled) —
      `kit-next-design-menu` FM01, FM02–FM05 heights
- [x] 2. `demo/order.ts` stack; `DesignDemo` owns it, `FramePanel` controlled, the surface paints in stack order —
      `kit-next-design-menu` order row test; `kit-next-design-select` FH01 slot `nth(1)`
- [x] 3. `useMenu`: right click on a frame, `Shift F10` / menu key, close and focus back; the actions —
      `kit-next-design-menu` FM06 tests, Esc / Lock, Edit text
- [x] 4. Scenarios FM01–FM06 and the `frame-context-menu` feature; index pins — `kit-next-index`, `kit-next-pages`
      green (0215196b)
- [x] 5. `e2e/kit-next-design-menu.spec.ts` — 14 passed

## Manual test scenarios

1. FM01 at 1440 × 900: the menu beside the hero, 214 × 448; hover rows; click `Paste`: nothing happens.
2. `Bring forward`: inspector `layer 2 of 6` → `layer 3 of 6`; reopen with `Shift F10` at the hero's lower left.
3. Right click on the paper: no menu; right click on `s1`: it is selected and its menu opens at the pointer.

Agent manual-qa does not drive the kit (it waits for the product's editor shell): the three scenarios are run as
`e2e/kit-next-design-menu.spec.ts` (FM01 off-row, order-row and right-click tests) at 1440 × 900, 14 passed; kit
`uikit:qa:quick` 63 passed, 0 console errors.
