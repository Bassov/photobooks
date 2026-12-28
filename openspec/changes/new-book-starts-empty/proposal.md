## Proposal

Task: new-book-starts-empty — A book made from a folder starts empty: nothing is laid out by itself (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- Folder read speed, the tray's drawing, the book file's format; any `uikit/` change.
- `src/editor/bookStore.ts`, `src/editor/pendingHashes.ts` (import-one-copy-per-frame's lane).

### Delta / Risk

- Empty: the editor opens on the new book's empty pages with the tray's `Reading photos` line; happy: the tray's `Fill empty frames` lays it out as one Undo step; interact: a photo placed during the read (then a reload) is the only one placed.
- The kit's tray takes no carry while it reads (`Tray.tsx` onCarry), so a hand drop waits for the read's end; recorded as a follow-up for the Owner.
