## Implementation

- [x] 1. `demo/spreadPanel.ts`: the panel's sample data and pure reducers (e2e GS02, GS04, GS03)
- [x] 2. `MasterSection`, `GridSection`, `BackgroundSection` and their Inspector.css rules (e2e IN02)
- [x] 3. `InspectorDemo`: the Spread panel for nothing selected, the surface drawn with the panel's grid (e2e GS04 "grid follows")
- [x] 4. Scenarios IN02 and GS01–GS04 (e2e "turn the Grid settings page built")
- [x] 5. `e2e/kit-next-design-inspector-spread.spec.ts` (5 tests green; D9 spec's empty-slot pin moved to Spread)

## Manual test scenarios

1. `/uikit/next/#/full/inspector?scenario=Spread` at 1440 × 900: Spread panel with Master (two changes), Grid Custom, Background.
2. Click `From master`: the eight fields read, grey, not typed; `Custom` opens them with the master's numbers.
3. Type 99 in Columns, Tab: it reads 12 and the spread shows twelve columns a page.
