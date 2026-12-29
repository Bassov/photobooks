## Proposal

Task: read-builds-its-index-once — Reading a folder builds its lists once, not for every 16 photos (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`).

### Scope out

- The walk (`src/assets/scan*`, `bookFromFolder.ts`, `useMakeBook.ts`) and the tray: the read takes the `File` the walk already hands over.
- `sourceRootEntryIndex.ts` (a later slice).

### Delta / Risk

- The walk's `File` is used only while a one-byte read of it succeeds; a file changed or gone since the walk fails that read and has its path resolved again, as before.
- `runChromeImport.ts` passes the read's index through (one option, no behaviour of its own).
