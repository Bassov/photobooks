## Implementation

- [ ] 1. `design/photo/fill.ts` + test: empty frames, the fill's count and the kit's sentences, `watchFill`.
- [ ] 2. `design/photo/usePlace.ts` + test: layout keys, `placePhoto` → `replaceIn`.
- [ ] 3. `design/photo/TrayLineHost.tsx` + test: one line, `Show photos` → `TrayHost`, `CarryLayer`, fill watch.
- [ ] 4. `design/slots/TrayLine.tsx` mounts the host; `slots.test.ts` drops it from the stand-ins.
- [ ] 5. `e2e/polka-design-photos.spec.ts`: P1–P3 Musts that the product can reach, paint checks.

## Manual test scenarios

1. `?ui=polka&fixture=painter`, open a spread, Design: one line `Photos · N of M placed · K unplaced · Show photos`.
2. `Show photos`: the full tray; carry an unplaced tile onto an empty frame: the photo lands, one Undo step.
3. `Fill empty frames`: the toast names the page or counts frames left; Undo takes it back.
4. A placed tile's click: its spread opens in Design with its frame picked. ⇧]: the next layout.
