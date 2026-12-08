## Implementation

- [x] 1. Reproduce: worker test publishes A, then B with A's photos unreadable; asserts 0 deletes of A's keys (red on main: 8 removed). `src/publish/publish.worker.test.ts`, f04fbd05
- [x] 2. `buildSiteTree` reports `incomplete` book dirs; the changed `exportSiteRun` drop test pins it. `src/editor/export/exportSiteRun.test.ts`, f04fbd05
- [x] 3. `planUpload` keep set; `publishSite` carries remote dirs of incomplete other books. `uploadPlan.pbt.test.ts`, `publishSite.test.ts`, f04fbd05
- [x] 4. Worker passes `carry` and `removedFrom`; done line names the book. `publishText.test.ts`, `publish.worker.test.ts`, f04fbd05

## Manual test scenarios

N/A (no UI change; covered by the worker integration test with the fake R2 bucket).
