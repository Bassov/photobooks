## Proposal

Task: journal-rare-questions — The edit journal asks no needless question in the rare cases that are left (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- Any looser rule for applying a record: a record is still applied only when it follows from exactly the disk's state.
- The folder-read files of the live big-folder lane (`bookStore`, `jpegHeadPass`, Tray, scan): not touched.

### Delta / Risk

- Security surface (Web Locks, IndexedDB): one shared lock name per folder id, same origin only; no data leaves the browser.
- What a read writes into an asset (date, orientation, head metadata) now counts as a file fact like size, never as an edit.
