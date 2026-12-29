## Proposal

Task: folder-record-written-rarely — The folder's record is written every few seconds, not for every 64 photos (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- Row-level IDB writes (one key per path): the whole-record write stays, only less often.
- Calling `flushFolderManifestPatches` when the book is left: the hook sits in off-limits files (`projectSession.ts` / `photoRootSession.ts`); the orchestrator files it.

### Delta / Risk

- Only the IDB write is deferred (3 s, then idle ≤ 500 ms; at once on page hide). `getSourceRootEntryIndex` overlays unwritten patches, so no reader sees or waits for a stale record; `clearSourceRootEntryIndex` drops them.
- A reload loses ≤ ~3.5 s of dims patches; the next walk keeps every path and decode writes the lost dims again.
