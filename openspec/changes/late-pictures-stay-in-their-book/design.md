## Decisions

1. Each kind of work reads `assetScope()` when it starts and compares it after every `await`, before any write (session file, thumb, tier seed, book-store record, DerivedCache put). Changed: that photo's work ends, nothing stored. One comparison per photo per resume.
2. The guard sits in the caller: it also writes the book store, which a guard in `setThumbUrl` / `retainAssetSource` would miss.
3. The import hands its start scope to `runJpegHeadPass` (started after a lazy chunk load) and to its late `onResult` / `onError`.
4. A left warm job is not settled (B reopened as A warms it again); `decodeThumbOnCacheMiss` re-checks its abort signal after the decode.

## Touch-set & Test Plan

| File                                  | Why                    |
| ------------------------------------- | ---------------------- |
| `src/editor/importPhotos.ts`          | scope at entry; guards |
| `src/editor/jpegHeadPass.ts`          | `scope` option; guards |
| `src/editor/thumbBackgroundWarm.ts`   | scope per job          |
| `src/editor/thumbMissDecode.ts`       | late retain; signal    |
| `src/editor/upgradeSessionAssets.ts`  | per-photo guard        |
| `src/polka/sample/sampleThumbs.ts`    | check after body read  |
| `openspec/specs/asset-source/spec.md` | delta scenario         |

- Reuse: `assetScope()`; tests switch books with `resetBookStore`.
- Tests: one A→B→finish unit test per kind of work next to each file, each failing without its guard. Browser: stage-9 walk, no new e2e.
