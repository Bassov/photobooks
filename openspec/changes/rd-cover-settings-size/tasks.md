## Implementation

- [x] 1. `demo/settings.ts`: the named sizes in mm, `measure()`, `cm()` (e2e `C12: a named size fills W and H`)
- [x] 2. `cover/SizeList/`: rows with measures, rule, tick; list 232 wide (e2e `BS03`)
- [x] 3. `SizeGroup`: pick fills W × H; Orientation swaps, off when square; typed → Custom (e2e `C12: a typed number`, `C12: a square size`)
- [x] 4. `SizeGroup`: wrong number draft, error field, `FieldMessage` line, Esc restores (e2e `BS04`, `C12: a number typed out of range`)
- [x] 5. `SettingsDemo`: top bar size from the value; scenarios BS03, BS04
- [x] 6. `e2e/kit-next-cover-settings-size.spec.ts` (6 passed; `kit-next-cover-*`, `kit-next-frame-*` 128 passed)

## Manual test scenarios

1. `#/full/book-settings?scenario=Page size list`: the list under Page size, measures at the right, tick on Custom; pick A4 → W 297, H 210, top bar `29.7 × 21 cm`.
2. `?scenario=A wrong number`: W 620 outlined with the triangle, the line under the row; Esc → 280, line gone, popover open.
