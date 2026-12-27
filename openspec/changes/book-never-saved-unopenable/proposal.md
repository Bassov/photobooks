## Proposal

Task: book-never-saved-unopenable (SoT: `.cache/agent/task.md`).

### Scope out

- File format version, `src/polka/editor/tray/Tray*`, `src/editor/photoRootSession.ts` (its removals go through `dispatchBookOp`); master items and text frames.

### Delta / Risk

- Data: parse empties a dead frame/cover/endpaper photo instead of refusing; other violations refused as today.
- Security: the book-load worker reply gains one integer count; no new data path.
