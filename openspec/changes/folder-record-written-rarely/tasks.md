## Implementation

- [x] 1. Done-when test: 640 patches spaced 2 ms (busy import, idle only on timeout) cost ≤ 2 full writes; 10 on present main — `src/project/session/sourceRootEntryIndex.flush.test.ts`.
- [x] 2. Replace the 64-patch cap and idle-only flush with one timed write per `PATCH_FLUSH_INTERVAL_MS` (then idle) — `src/project/session/sourceRootEntryIndex.ts`.
- [x] 3. Write at once on `pagehide` / hidden `visibilitychange`; export `flushFolderManifestPatches` for leaving the book — flush test (hide, leave cases).
- [x] 4. Reads overlay unwritten patches; clear drops them and waits for a write in flight — flush test (read case), `sourceRootEntryIndex.test.ts`.
- [x] 5. Reload mid-read + next scan: every path in the record, written dims kept — flush test (reload case).

## Manual test scenarios

N/A — no interface change (task `Browser check: N/A`). Tile timing before the read ends is unaffected by construction: every patch caller is fire-and-forget (`folderManifestWrite.ts`), and the in-memory book/gallery state never reads this record during a read.
