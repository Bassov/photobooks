## Decisions

1. `dropDeadAssetRefs(book)` (`src/core/deadRefs.ts`): image frames (local copies too), cover panels and endpapers whose photo is not in `assets` are emptied (`withoutPlacement`, `clearRemovedCoverAssets`); same book when nothing is dead, plus the count of distinct dead ids.
2. History is kept: `moveHistory` passes the restored book through it, so Undo/Redo bring the frame back empty. One scan of the book per move, independent of history length; nothing per edit.
3. Load: `parseBook` runs it before the invariants and notes the count in a `WeakMap`; the worker reply carries the count and the client notes it again, so storage types stay. `activateLoadedBook` then says how many photos can’t be found.
4. Save: `serializeBook` (book.json and leave copy) runs it too.

## Touch-set & Test Plan

| File                                      | Why               |
| ----------------------------------------- | ----------------- |
| `src/core/deadRefs.ts`                    | helper, load note |
| `src/core/ops/gallery.ts`                 | shared unplace    |
| `src/core/parse.ts`                       | parse, serialize  |
| `src/core/index.ts`                       | exports           |
| `src/editor/bookStore.ts`                 | `moveHistory`     |
| `src/project/fsa/bookLoad.ts`             | count in reply    |
| `src/project/fsa/bookLoadWorkerClient.ts` | note on receipt   |
| `src/editor/session/libraryActivation.ts` | status            |

- Reuse: preflight "can’t be found" wording.
- Tests: `src/core/deadRefs.test.ts`, `src/core/parse.test.ts` (damaged fixture), `src/editor/bookStore.deadRefs.test.ts` (each removal path, cover, endpaper, several), a `*.pbt.test.ts`, e2e with reload.
