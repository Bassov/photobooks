## Implementation

- [x] 1. Failing tests first: rescan 200 files, session upgrade, relink apply assert 0 `arrayBuffer()` calls (fail on main: 400 / 24 / 1 reads)
- [x] 2. Memory asset source stores a `Blob` body; reads only in `readForHash` (`src/assets/memory.ts`, `memory.test.ts`)
- [x] 3. Relink rescan, relink apply and session upgrade seed the `File` (`rescan.ts`, `apply.ts`, `upgradeSessionAssets.ts`)
- [x] 4. Library import seed keeps the `File`; no worker source body (`seedLibraryImport.ts`, `importPhotos.ts` + tests)

## Manual test scenarios

N/A — no UI change; relink paint is covered by e2e `missing-assets-relink`.
