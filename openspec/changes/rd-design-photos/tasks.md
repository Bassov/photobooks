## Implementation

- [ ] 1. `Tray`: `onHide` (`Hide photos`), `tipOf`, `tipped`, `onGo`; the Design footer's 40 ↔ 98 run in `Tray.css`
- [ ] 2. `spreads.ts` `bookSpread`, `photos.ts` (placed, place of a photo, its words), `DesignStart` additions
- [ ] 3. `DesignDemo`: holder of spread + tray state, the tray in its slot, going to a photo's place
- [ ] 4. Picking: `FramePanel` empty frame + `PhotoSection` `onPlace`, the menu rows, the status line, Esc, Undo
- [ ] 5. Scenarios PD01–PD05, the `photos-in-design` page notes
- [ ] 6. e2e `kit-next-design-photos.spec.ts`

## Manual test scenarios

1. PD02 at 1440 × 900: `Hide photos` folds the tray to one line; `Show photos` raises it again.
2. PD02: `Place photo…`, a click on an unplaced tile fills the empty frame; the tile now has the tick.
3. PD02: the pointer on the tile of photo 07 shows `On pages 7–8`; a click on the tile of 05 shows pages 5–6.
