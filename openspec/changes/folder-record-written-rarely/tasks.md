## Implementation

- [x] 1. Done-when test: 640 patches spaced 2 ms (busy import, idle only on timeout) cost ≤ 2 full writes; 10 on present main — `src/project/session/sourceRootEntryIndex.flush.test.ts`.
- [x] 2. Replace the 64-patch cap and idle-only flush with one timed write per `PATCH_FLUSH_INTERVAL_MS` (then idle) — `src/project/session/sourceRootEntryIndex.batch.test.ts`, commit 75138a8a.
- [x] 3. Write at once on `pagehide` / hidden `visibilitychange`; export `flushFolderManifestPatches` for leaving the book — `src/project/session/sourceRootEntryIndex.flush.test.ts`, commit 75138a8a.
- [x] 4. Reads overlay unwritten patches; clear drops them and waits for a write in flight — `src/project/session/sourceRootEntryIndex.flush.test.ts`, `src/project/session/sourceRootEntryIndex.test.ts`.
- [x] 5. Reload mid-read + next scan: every path in the record, written dims kept — `src/project/session/sourceRootEntryIndex.flush.test.ts`, commit 75138a8a.

## Manual test scenarios

N/A — no interface change (task `Browser check: N/A`). Tile timing before the read ends is unaffected by construction: every patch caller is fire-and-forget (`folderManifestWrite.ts`), and reads overlay unwritten patches (flush test "a read sees pending patches before they are written"). `e2e/polka-import-perf.spec.ts` passed locally (2/2, import LoAF budget); no 4x 8,333-photo run was made.
