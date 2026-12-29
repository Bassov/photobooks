## Implementation

- [x] 1. Drop the `previewAspect.ts` and `upgradeSessionAssets.ts` excludes from `quality/gates.json`, `stryker.config.mjs` and `stryker.mutate.md` (commit 9b33a91a).
- [x] 2. Kill `previewAspect.ts` survivors through `restoreAspectFromDecode` / `restoreAspectFromImage` / `restoreAspectFromPreview` in `previewAspect.test.ts` (Stryker 68.63 → 99.02, 0 NoCoverage).
- [x] 3. Kill `upgradeSessionAssets.ts` survivors through `upgradeSessionAssetsForLibrary` in `upgradeSessionAssets.test.ts` (Stryker 60.42 → 97.92, 0 NoCoverage).

## Manual test scenarios

N/A — no interface change (tests and mutation config only).
