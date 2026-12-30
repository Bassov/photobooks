## Proposal

Task: photo-list-write — Editing a page writes a small book file; the photo list has its own (scope / Done when / Browser check: `.cache/agent/task.md`; design: `shared/research/photo-index-2026-12-29.md` sections 3, 5 D, 6).

### Scope out

- No new `schemaVersion`; no change to the reader (slice C) beyond the reply flag `listed`.
- Site export / published revisions (slice B), head pass after a rescan (slice F).

### Delta / Risk

- Data: a wrong "same object" skip could write a small `book.json` without its tray in `photos.json`. The record is set only by a load that saw `photoList` or by a finished write; every other path writes the list.
