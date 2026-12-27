## Proposal

Task: read-261227-2-photos-removed-from-tray-come — Bug: Photos removed from the tray come back when the book is opened again or Check for new photos runs (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`).

### Scope out

- No UI to list or restore removed photos one by one (the way back is Change photo folder… to the same folder).
- The folder's saved entry index in IDB stays as it is (it describes the folder, not the book).

### Delta / Risk

- Book data: new optional top-level `removedPhotos` in `book.json` (no schema version bump; absent = empty). Risky work, reviewed by another agent.
