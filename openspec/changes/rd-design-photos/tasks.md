## Implementation

- [x] 1. `Tray`: `onHide` (`Hide photos`), `tipOf`, `tipped`, `onGo`; the Design footer's 40 ↔ 98 run in `Tray.css`
      (e2e `kit-next-design-photos` PD01, PD02, painted test; ef75225b)
- [x] 2. `spreads.ts` `bookSpread`, `photos.ts` (placed, place of a photo, its words), `DesignStart` additions (PD04,
      PD05 tests; ef75225b)
- [x] 3. `DesignDemo`: holder of spread + tray state, the tray in its slot, going to a photo's place (click test;
      ef75225b)
- [x] 4. Picking: `FramePanel` empty frame + `PhotoSection` `onPlace`, the menu rows, the status line, Esc, Undo (PD03
      and Esc tests; ef75225b)
- [x] 5. Scenarios PD01–PD05, the `photos-in-design` page notes (`uikit:qa:quick` 63/63; ef75225b)
- [x] 6. e2e `kit-next-design-photos.spec.ts` (8/8 green)

## Manual test scenarios

1. PD02 at 1440 × 900: `Hide photos` folds the tray to one line; `Show photos` raises it again.
2. PD02: `Place photo…`, a click on an unplaced tile fills the empty frame; the tile now has the tick.
3. PD02: the pointer on the tile of photo 07 shows `On pages 7–8`; a click on the tile of 05 shows pages 5–6.

Manual QA: the agent's manual-qa cannot drive the kit (it waits for the product's editor shell); the three scenarios
are covered by `e2e/kit-next-design-photos.spec.ts` (PD02, PD03, PD04, PD05 and the click test) and
`pnpm uikit:qa:quick`.
