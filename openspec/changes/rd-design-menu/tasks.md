## Implementation

- [ ] 1. `FrameMenu/rows.ts` rows + `FrameMenu` (popover at a point, F8 `Menu` 214 wide, off rows disabled)
- [ ] 2. `demo/order.ts` stack; `DesignDemo` owns it, `FramePanel` controlled, the surface paints in stack order
- [ ] 3. `useMenu`: right click on a frame, `Shift F10` / menu key, close and focus back; the actions
- [ ] 4. Scenarios FM01–FM06 and the `frame-context-menu` feature; index pins
- [ ] 5. `e2e/kit-next-design-menu.spec.ts`

## Manual test scenarios

1. FM01 at 1440 × 900: the menu beside the hero, 214 × 448; hover rows; click `Paste`: nothing happens.
2. `Bring forward`: inspector `layer 2 of 6` → `layer 3 of 6`; reopen with `Shift F10` at the hero's lower left.
3. Right click on the paper: no menu; right click on `s1`: it is selected and its menu opens at the pointer.
