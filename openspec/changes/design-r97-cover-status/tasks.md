## Implementation

- [x] 1. `carryStatus.ts` + `CarryStatus.tsx`: the kit's words, `useCarryLine`, the kit's `StatusLine` at the table's top centre (unit `carryStatus.test.tsx`).
- [x] 2. Cover and Endpaper screens render `CarryStatus` with their sentence (unit `CoverScreen.test.tsx`, `EndpaperScreen.test.tsx`).
- [x] 3. `Toasts.tsx`: the Cover and Endpaper toasts above the bar (unit `Toasts.test.tsx`).
- [x] 4. `e2e/polka-cover-status.spec.ts`: M290 on the Cover and both endpapers, M291 on the Cover and the front endpaper.

## Manual test scenarios

1. Cover at 1440 × 900: carry a tray photo over the front → the line `Drop on the front to make it the cover’s photo` at the table's top centre; Esc → it fades away; drop → the cover's photo, the line gone.
2. Front and back endpaper: the same with `Drop on the endpaper to lay the photo across it`.
3. Remove the cover's photo and an endpaper's photo → the toast 12 px above the bar, the bar fully visible.

`pnpm agent manual-qa`: blocked at the welcome screen (the driver's `start-session` click is intercepted), none of the three reached. Evidence instead, `e2e/polka-cover-status.spec.ts` at 1440 × 900 (5 passed locally):

- OK 1 — `Cover: carried over the front it says so; gone after Esc, a release on the tray, and the drop`.
- OK 2 — `Front endpaper: …` and `Back endpaper: carried over the sheet it says so; gone after Esc and the drop`.
- OK 3 — `Cover: Photo removed from the cover …` and `Front endpaper: Photo removed from the endpaper …` (kit rect, bar top hit probe).
