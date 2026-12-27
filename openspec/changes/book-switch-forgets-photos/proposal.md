## Proposal

Task: book-switch-forgets-photos — A book never shows or prints the photos of another book (SoT: `.cache/agent/task.md`).

### Scope out

- Photo ids stay as they are; no migration of books already made.
- No edits outside the touch-set (off-lane: `bookStore.ts`, `projectSession.ts`, `publish/**`, `startPrint`).

### Delta / Risk

- Caches keyed by photo id are keyed by the open book too; a left book's late reads are aborted on the switch.
