## Implementation

- [ ] 1. Reproduce: worker test publishes A, then B with A's photos unreadable; asserts 0 deletes of A's keys (red on main).
- [ ] 2. `buildSiteTree` reports `incomplete` book dirs; the changed `exportSiteRun` drop test pins it.
- [ ] 3. `planUpload` keep set; `publishSite` carries remote dirs of incomplete other books.
- [ ] 4. Worker passes `carry` and `removedFrom`; done line names the book.

## Manual test scenarios

N/A (no UI change; covered by the worker integration test with the fake R2 bucket).
