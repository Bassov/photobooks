## Proposal

Task: journal-one-kind — one kind of set-aside record, one listing of a book's records (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- No change by which a record is applied without following from exactly the disk's state, or a newer book on disk is overwritten.
- `subscribeBookPool`, read/import pacing, `bookStore.ts`, `photoRootSession.ts`, the tray and scan code.

### Delta / Risk

- Removing a book drops folder names no record uses; a name another tab holds with no record yet comes back as a new name, which costs at most a needless question, never an edit.
- UI: the existing journal dialog gets a damaged-record wording (Keep / Discard); the status line is the existing one. No new scrollport, no kit edit.
