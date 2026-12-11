## Implementation

- [x] 1. `tone` in the generator; `thailand.data.ts` generated again (699761bd; diff adds only `tone`, its type field, the source sha256)
- [x] 2. `core/arrival.ts` + `arrival.test.ts` (699761bd; 15 tests)
- [x] 3. `ui/Picture/` (`Picture`, `PictureHold`, `groundOf`, CSS) + `Picture.test.ts` (699761bd; 15 tests)
- [x] 4. Fixtures: `pictureFade` / `__pkStillPictures`, `photoNet` (699761bd; kit e2e green with the default)

## Manual test scenarios

N/A: no place renders `Picture` yet (Spec 9 L1 "Shows nothing"); L2–L6 carry the browser checks.
