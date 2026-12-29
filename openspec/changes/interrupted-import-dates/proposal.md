## Proposal

Task: interrupted-import-dates — Photos of an interrupted import get their dates (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- Writing `photos.json` (photo-list-write).
- The tray's own notice slot (`TrayHost.tsx`, off limits): the line stands on the table's status line, as the open's other load sentence does.

### Delta / Risk

- Reproduced on main: after a reload at 96 of 200, the 104 listed-but-unread rows never get a date (the rescan's priority phase only re-attaches files); after a lost list, 0 of 40.
- Main thread: the date pass reads in slices of 16 with a paint between, after the priority phase.
