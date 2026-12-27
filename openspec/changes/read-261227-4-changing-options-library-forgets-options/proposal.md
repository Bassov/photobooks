## Proposal

Scope/acceptance SoT: `.cache/agent/task.md`.

### Scope out

- Per-library tags: `libraryId` is not unique per folder.
- Pruning on book delete (`projectSession`, off limits).

### Delta / Risk

- A write drops no entry; `writePdfOptions` loses `libraryIds`, `usePdfOptions` stops listing the library. Spec `publish`: a write keeps every other book's entry.
- Risk: deleted books' entries stay (~50 bytes each).
