## Decisions

1. `createMemoryAssetSource` stores a `Blob` per file (`body`), not an `ArrayBuffer`. `seedFile` takes `Blob | ArrayBuffer`: a `File`/`Blob` is kept as is (immutable, no read); an `ArrayBuffer` is wrapped in `new Blob([bytes])`, which copies at construction and keeps the old isolation.
2. `scanRoot` uses `body.size`; `resolveFile` returns `new File([body], name)` (shares the data, no read); `readForHash` is the only place that reads (`body.arrayBuffer()`), nothing keeps the result, and a rejected read returns `not-found`.
3. Callers seed the `File` they already hold: relink rescan, relink apply, session upgrade, library import seed. `seedAndHashEntry` drops its `bytes` option; `importPhotos` stops asking the worker for the source body.
4. `applyRelinkEntries` no longer awaits anything; it stays Promise-returning so callers do not change.

## Touch-set & Test Plan

| Path                                         |
| -------------------------------------------- |
| `src/assets/memory.ts`                       |
| `src/assets/memory.test.ts`                  |
| `src/editor/relink/rescan.ts`                |
| `src/editor/relink/rescan.test.ts`           |
| `src/editor/relink/apply.ts`                 |
| `src/editor/relink/apply.test.ts`            |
| `src/editor/upgradeSessionAssets.ts`         |
| `src/editor/upgradeSessionAssets.test.ts`    |
| `src/editor/seedLibraryImport.ts`            |
| `src/editor/seedLibraryImport.test.ts`       |
| `src/editor/importPhotos.ts`                 |
| `src/editor/importPhotos.identity.test.ts`   |
| `docs/roadmap/P5/review-f9-relink-memory.md` |

- Reuse: the existing `AssetSource` contract suite (`runAssetSourceContract`) still runs against the memory source.
- Unit: 200-file rescan + resolve with per-File `arrayBuffer` spies (0 reads, lazy `readForHash` still returns bytes); 24-asset session upgrade (0 reads); relink apply (0 reads, `resolveFile` size, lazy `readForHash`); memory source File vs ArrayBuffer seed; import seeds the `File` and asks no `returnSource`.
- e2e: existing `missing-assets-relink` and the changed lane (no new spec; no UI change).
