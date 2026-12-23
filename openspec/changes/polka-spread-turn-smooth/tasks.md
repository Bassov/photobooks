## Implementation

- [x] 1. A turn keeps the Design panel mounted; the Spread panel's held-off switch resets per spread (`Design.test.tsx`, `SpreadPanel.test.tsx`).
- [x] 2. The tray keeps its tile list while the tiles read the same (`useSame.test.ts`).
- [x] 3. Book settings: a page-number change draws Page numbers alone; a change from another group keeps the latest numbers (`BookSettingsView.test.ts`).

## Manual test scenarios

1. Design, 40-spread book: Next spread through all 40 by the arrow button — no stutter, flash or jump; the Inspector shows each spread's Grid and Master.
2. Book settings on a master used by 40 spreads: Page numbers Show on — the folios appear on the open spread; then Endpapers and Page size still change the book with the numbers kept on.
