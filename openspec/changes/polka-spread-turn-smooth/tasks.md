## Implementation

- [x] 1. A turn keeps the Design panel mounted; the Spread panel's held-off switch resets per spread (`Design.test.tsx`, `SpreadPanel.test.tsx`).
- [x] 2. The tray keeps its tile list while the tiles read the same (`useSame.test.ts`).
- [x] 3. Book settings: a page-number change draws Page numbers alone; a change from another group keeps the latest numbers (`BookSettingsView.test.ts`).
- [x] 4. A turn keeps the Design table and its bar; the kit camera fits again on `turn` (`Design.test.tsx`, `Table.test.ts`).
- [x] 5. A book op that leaves the Spread panel's grid and masters, or a text frame's Frame section, as they read keeps their fields (`gridValues.test.ts`, `SectionHost.test.tsx`, `frameValues.test.ts`).

## Manual test scenarios

1. Design, 40-spread book: Next spread through all 40 by the arrow button — no stutter, flash or jump; the Inspector shows each spread's Grid and Master.
   - problem (harness entry, not reached): `pnpm agent manual-qa` times out on the welcome `start-session` click.
   - OK (Playwright on the painter book, 39 turns): no frame without the paper, one content transform throughout (fit), the same `.pk-table-view` node, 39 distinct pages; the Inspector reads `Pages 78`, Master, Grid; zoomed in, a turn stands at fit again. Stutter: the `polka table` turn gate.
2. Book settings on a master used by 40 spreads: Page numbers Show on — the folios appear on the open spread; then Endpapers and Page size still change the book with the numbers kept on.
   - problem (harness entry, not reached): as above.
   - OK by e2e and unit: the `polka text` page-numbers gate (folios stand on the spread), `BookSettingsView.test.ts` (Show, then Endpapers keeps the numbers).
