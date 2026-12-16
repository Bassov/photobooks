## Implementation

- [ ] 1. `quiet.ts` (+ test): `takesPick`, `quietFrames`, `leftOutText`, `useQuiet`; `arrange.ts` uses `takesPick`.
- [ ] 2. `SpreadHost.tsx` (+ test): the quiet `+` through `OnTable`'s `frames`.
- [ ] 3. `arrange.ts` / `usePick.ts` (+ test): a turned frame picks inside its turned box.
- [ ] 4. `CropHost.tsx` (+ test): the pale hole turns with the frame.
- [ ] 5. `loadPainterFixture.ts` `&designed=1` (+ test).
- [ ] 6. `e2e/polka-designed-spread.spec.ts`: G1, G2, G3.

## Manual test scenarios

1. `?ui=polka&fixture=painter&designed=1`: open pages 2–3; the turned frame, White mat, Hairline, Title and Body
   are drawn; the `+` stands at the Body's lower right corner.
2. Click the turned photo near a corner of its turned box: it picks; the ring, corners and pale photo turn with it.
3. Open pages 4–5 (no text): no `+`.
