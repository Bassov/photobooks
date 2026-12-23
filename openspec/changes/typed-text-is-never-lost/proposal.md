## Proposal

Scope/acceptance SoT: `.cache/agent/task.md`.

### Scope out

- The old editor (`src/editor/*`): its fields write per change or through `textEditStore`.
- The library list's rename: it writes the library, not an open book.

### Delta / Risk

- e2e locks: while text waits the bar reads `Unsaved changes`/`Saving…`, never `Saved`; the caption and title are in storage without Enter and back after reload.
- Risk: a write mid-typing resets a field drawn from the book (master name): guarded.
