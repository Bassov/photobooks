## Implementation

- [x] 1. `useCustom.ts` + test: `customOf`, `saveAsTemplate` (add / same / tie, `Template N`, `pages: 1` on a page). (`useCustom.test.ts`)
- [x] 2. `useLayoutsBar.tsx` + test: the `Custom` tile row; Shuffle from Custom; the `layout-gone` toast in `takeLayout`. (`useLayoutsBar.test.tsx` "the Custom tile (P16b)")
- [x] 3. `useSheet.ts` + test: `custom`, `pressed` null, `save` wired (tab, chip, naming, flash on same). (`useSheet.test.tsx` "Custom and Save as template (P16b)")
- [x] 4. `e2e/polka-custom.spec.ts`: Z1–Z4 at 1440 × 900 and 1024 × 768, paint checks (8 passed locally).

## Manual test scenarios

`pnpm agent manual-qa`: problem (harness) — "expected editor-shell visible / observed missing" on all three: the harness waits for the old editor's shell, the polka tree never shows it. Covered instead by `e2e/polka-custom.spec.ts` Z1–Z4 (8 passed locally, 1440 × 900 and 1024 × 768).

1. Arrange, a spread with a frame moved 0.6 mm: the bar's first tile is `Custom`, pressed; the sheet shows the own line.
2. `Save as template`: `Template N` on My templates, pressed; Save again: nothing added, the tile flashes.
3. From Custom take a layout: the toast `… The arrangement you made is gone` with Undo; Undo brings the frames back.
