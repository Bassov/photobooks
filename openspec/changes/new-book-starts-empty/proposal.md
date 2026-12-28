## Proposal

Task: new-book-starts-empty (SoT: `.cache/agent/task.md`).

### Scope out

- Folder read speed, tray drawing, book file format; any `uikit/` change.
- `src/editor/bookStore.ts`, `src/editor/pendingHashes.ts` (another lane).

### Delta / Risk

- e2e locks: empty pages plus the tray's reading line; `Fill empty frames` fills; a photo placed during the read survives a reload alone.
- The kit's tray takes no carry while it reads: follow-up for the Owner.
