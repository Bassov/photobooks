## Proposal

Task: edit-journal — Edits are safe at once: a journal in the browser, the disk follows in the background (scope / Done when / Browser: `.cache/agent/task.md`; the plan: `.cache/agent/plan.md`).

### Scope out

- A log of single operations (one small-book record per book is enough: 1–3.5 ms at 8,333 photos).
- The formats of `book.json` and `photos.json`; the session database `photobooks-session` (its version stays 5).
- The tray order of unplaced photos edited only in the tray: they come back from `photos.json` and the folder scan.

### Delta / Risk

- Recovery changes from "apply the leave copy" to "apply only when the disk is still the state the edits follow from"; a moved-on disk is never overwritten and asks (kit `Dialog`). UI: the question shown (happy: Keep as a copy makes a second book; Discard leaves the disk book), no question when nothing was left.
- Security: a new IndexedDB database of the origin holding book JSON only (no handles, no blobs); every record is checked with `parseBook` before use.
