## Implementation

- [ ] 1. `carryStatus.ts` + `CarryStatus.tsx`: the kit's words, `useCarryLine`, the kit's `StatusLine` at the table's top centre (unit `carryStatus.test.tsx`).
- [ ] 2. Cover and Endpaper screens render `CarryStatus` with their sentence (unit `CoverScreen.test.tsx`, `EndpaperScreen.test.tsx`).
- [ ] 3. `Toasts.tsx`: the Cover and Endpaper toasts above the bar (unit `Toasts.test.tsx`).
- [ ] 4. `e2e/polka-cover-status.spec.ts`: M290 on the Cover and both endpapers, M291 on the Cover and the front endpaper.

## Manual test scenarios

1. Cover at 1440 × 900: carry a tray photo over the front → the line `Drop on the front to make it the cover’s photo` at the table's top centre; Esc → it fades away; drop → the cover's photo, the line gone.
2. Front and back endpaper: the same with `Drop on the endpaper to lay the photo across it`.
3. Remove the cover's photo and an endpaper's photo → the toast 12 px above the bar, the bar fully visible.
