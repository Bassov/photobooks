## Implementation

- [x] 1. Masters carry grid, `Same on all sides` and page numbers (`masters/demo/masters.ts`); `MasterPaper` and `MasterSurface` draw them live (2fca11e7; e2e "A Columns change redraws …")
- [x] 2. `MasterInspector`: header, Name, Grid (own composition), Page numbers; in `MasterSurface`'s inspector slot via `EditDemo` (e2e ME01, ME02, Name)
- [x] 3. `TakingSurface`: pages 7–8 and 11–12 open in Design from the demo's whole book with the master's grid and numbers (e2e Columns paint on 11–12, switch test)
- [x] 4. Scenario ME09 `Page numbers switched off` (e2e ME09)
- [x] 5. `e2e/kit-next-masters-inspector.spec.ts` (6 passed)

## Manual test scenarios

1. ME01 at 1440 × 900: the panel reads `Master A`, `Default, used on 11 spreads`; Columns 4 + Enter redraws the grid; `Done`: A's row picture has four columns; a click on pages 11–12 shows four columns a page.
2. ME01: `Show on this master` off: the `#` chips leave; the section reads `Its spreads print no page numbers`.
3. ME02: B's numbers 6, 3, 5, 5; 76, 18, 18, 18; both switches off.

- OK 1–3: walked by `e2e/kit-next-masters-inspector.spec.ts` in Chromium at 1440 × 900 (paint probes for the grid and the chips); `pnpm uikit:qa:quick` 63 passed. The agent manual-qa harness drives the product editor, not the kit, so it was not run.
- ui-review: pass; low: `Change in Book settings` goes nowhere until rd-settings brings Book settings to the new kit.
