## Implementation

- [ ] 1. Masters carry grid, `Same on all sides` and page numbers (`masters/demo/masters.ts`); `MasterPaper` and `MasterSurface` draw them live
- [ ] 2. `MasterInspector`: header, Name, Grid (own composition), Page numbers; in `MasterSurface`'s inspector slot via `EditDemo`
- [ ] 3. `TakingSurface`: pages 7–8 and 11–12 open in Design from the demo's whole book with the master's grid and numbers
- [ ] 4. Scenario ME09 `Page numbers switched off`
- [ ] 5. `e2e/kit-next-masters-inspector.spec.ts`

## Manual test scenarios

1. ME01 at 1440 × 900: the panel reads `Master A`, `Default, used on 11 spreads`; Columns 4 + Enter redraws the grid; `Done`: A's row picture has four columns; a click on pages 11–12 shows four columns a page.
2. ME01: `Show on this master` off: the `#` chips leave; the section reads `Its spreads print no page numbers`.
3. ME02: B's numbers 6, 3, 5, 5; 76, 18, 18, 18; both switches off.
