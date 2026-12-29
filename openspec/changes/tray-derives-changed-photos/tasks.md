## Implementation

- [x] 1. `trayPhotoKeeper`: only changed photos are derived, unchanged entries and an unchanged list keep identity (`trayPhotos.test.ts` 8,000-photo patch test).
- [x] 2. `TrayHost`: placed marks memoised on the spreads, the fill check reads the first fill photo (`firstFillPhoto`), the whole fill order only on the press.
- [x] 3. `sameItems`: the same list / item reads the same without key lists (`useSame.test.ts`).
- [x] 4. Relink garbage named by the sample: the problem revision made once per published snapshot, a replace with the same statuses publishes nothing, the auto-detect gallery key joined only for a new gallery array (`hatch.test.ts`, `statusStore.test.ts`, `autoDetect.test.ts`).
- [x] 5. e2e `polka-tray-grows-perf.spec.ts`: 1,000 photos at 4x, first tile within 5 s, the tray grows during the read, order and counts right in every sample.

## Manual test scenarios

1. Tray during a read of 1,000 photos (4x throttle): mid-read and at the end, order, placed marks and counts.
2. A changed sort and photos removed in the middle while the tray is full.
