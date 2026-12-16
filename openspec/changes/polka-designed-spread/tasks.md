## Implementation

- [x] 1. `quiet.ts` (+ test): `takesPick`, `quietFrames`, `leftOutText`, `useQuiet`; `arrange.ts` uses `takesPick`.
      (`quiet.test.ts`)
- [x] 2. `SpreadHost.tsx` (+ test): the quiet `+` through `OnTable`'s `frames`. (`SpreadHost.test.tsx`: "marks a
      text frame whose words are left out", "no text: no quiet +")
- [x] 3. `arrange.ts` / `usePick.ts` (+ test): a turned frame picks inside its turned box. (`arrange.test.ts`,
      `SpreadHost.test.tsx` "picks a turned photo by its turned box")
- [x] 4. `CropHost.tsx` (+ test): the pale hole turns with the frame. (`CropHost.test.tsx` 90° and 30°)
- [x] 5. `loadPainterFixture.ts` `&designed=1` (+ test). (`painterFixture.test.ts`)
- [x] 6. `e2e/polka-designed-spread.spec.ts`: G1, G2, G3 (5 tests, green on a local `VITE_TEST_FIXTURES=1` build).

## Manual test scenarios

1. `?ui=polka&fixture=painter&designed=1`: open pages 2–3; the turned frame, White mat, Hairline, Title and Body
   are drawn; the `+` stands at the Body's lower right corner.
2. Click the turned photo near a corner of its turned box: it picks; the ring, corners and pale photo turn with it.
3. Open pages 4–5 (no text): no `+`.

`pnpm agent manual-qa` (2026-12-16): problem 1–3 "expected editor-shell visible / observed missing": the harness
waits for the old editor's shell and cannot drive `?ui=polka` (known harness gap). Each scenario is covered by
`e2e/polka-designed-spread.spec.ts` instead (G1 table + empty case, G2 pick).
