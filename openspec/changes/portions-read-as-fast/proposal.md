## Proposal

Task: portions-read-as-fast — A big folder is read as fast as before the editor opened at once (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- The scan worker (`scan.worker.ts`) still sends portions without `File`s; the read looks them up on the page.
- `importScannedEntriesInBatches` (`photoRootSession.ts`, another live lane) stays as it is: one run per stretch the walk is ahead, not literally one per read.

### Delta / Risk

- Cause, profiled: the read resolved every walked path again, one by one; set-up per portion cost ~0.1 s in all.
- A file changed between the lookup and its batch is resolved again by the read, as before.
