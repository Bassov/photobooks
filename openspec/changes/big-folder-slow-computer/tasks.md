## Implementation

- [x] 1. `e2e/polka-big-folder.spec.ts` asserts the longest task: ≤ 100 ms plain, ≤ 200 ms at 4x CPU.
- [x] 2. The scan worker's portions carry each walked `File` (`src/assets/scan.worker.ts`; `scan.worker.test.ts`).
- [x] 3. The read's snapshot beat is 1 s (`src/editor/bookStore.ts` `READ_BEAT_MS`; `bookStore.readPace.test.ts`, 83dbca092).
- [x] 4. The tray keeper keeps an entry while its session meta is the same record (`TraySource.stamp`; `trayPhotos.test.ts` "a stamped source").

## Manual test scenarios

N/A: no interface change. The perf spec `e2e/polka-big-folder.spec.ts` (plain and 4x) is the observable.
