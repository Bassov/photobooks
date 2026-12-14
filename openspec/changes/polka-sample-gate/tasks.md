## Implementation

- [x] 1. Door `src/polka/kitSample.ts` + its lines in `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, README; tests (`kitSample.test.ts`, `check-polka-tree.test.mjs` "third door").
- [x] 2. `public/_headers` `connect-src` + the `BASE` origin; `src/perf/headers.test.ts` "exactly the sample origin", `e2e/csp-connect.spec.ts` pin.
- [x] 3. `src/polka/sample/sampleSource.ts` (width, typed failures, 10 s timeout) + `sampleSource.test.ts`.
- [x] 4. `openSessionOnlyBook` in `src/editor/projectSession.ts`, covered by `openSampleBook.test.ts` ("writes nothing", "refuses while a library book is open").
- [x] 5. `src/polka/sample/openSampleBook.ts` + `openSampleBook.test.ts` (book shape, gate read, nothing written).
- [x] 6. Test hook `sampleTestApi.ts` loaded by `mountPolka.tsx` + `sampleTestApi.test.ts`, `mountPolka.test.tsx`.
- [x] 7. `e2e/polka-sample-gate.spec.ts` (2 tests, deploy CSP applied).

## Manual test scenarios

N/A: no UI (P08b draws the sample line); the e2e drives the engine with the host stubbed.
