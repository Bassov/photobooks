## Implementation

- [x] 1. `design/photo/fill.ts` + test: empty frames, the fill's count and the kit's sentences, `watchFill`.
      Evidence: `fill.test.ts` (16 tests), stryker:diff OK.
- [x] 2. `design/photo/usePlace.ts` + test: layout keys, `placePhoto` → `replaceIn`, `createDesignCarry`.
      Evidence: `usePlace.test.tsx`, stryker:diff OK.
- [x] 3. `design/photo/TrayLineHost.tsx` + test: one line, `Show photos` → `TrayHost`, the kit's `Carried`, fill
      watch while the tray is shown. Evidence: `TrayLineHost.test.tsx`.
- [x] 4. `design/slots/TrayLine.tsx` mounts the host; `slots.test.ts` drops it from the stand-ins.
      Evidence: `slots.test.ts`.
- [x] 5. `e2e/polka-design-photos.spec.ts`: P1–P3 Musts that the product can reach, paint checks.
      Evidence: 6/6 passed locally.

## Manual test scenarios

1. `?ui=polka&fixture=painter`, open a spread, Design: one line `Photos · N of M placed · K unplaced · Show photos`.
   OK (e2e `P1 "One line"`: 40 px, texts, paint; manual-qa blocked at the welcome header, a harness problem).
2. `Show photos`: the full tray; carry an unplaced tile onto an empty frame: the photo lands, one Undo step.
   OK (e2e `P1 "Photos shown"`: carried photo on top, lands in r1, painted).
3. `Fill empty frames`: the toast names the page or counts frames left; Undo takes it back.
   OK (e2e `P2 "Fill, frames left over"`, `P2 "Fill empty frames, one photo"` + `Fill off`).
4. A placed tile's click: its spread opens in Design with its frame picked. ⇧]: the next layout.
   OK (e2e `P1 "Going to its place"`, `P3 "A layout by key"`).
