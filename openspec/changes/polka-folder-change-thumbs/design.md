## Decisions

1. `retainAssetSource` signals the newly readable ids once per microtask; relink auto-detect re-runs on it, so a `missing` mark from the asking folder clears after `Allow access` with no later publish.
2. A thumb miss that found no File waits (with its cache key) and asks again on that File's retain; reset and removal forget it.
3. `askThumbDecode` (`assetPool.ts`): a tile's ask runs a deferred decode for its owner and no later one defers, so the import hears a failure (`not added`) whoever reads first.
4. `discardFailedImport` keeps a photo while a making runs, so a tile's ask failing before the placing does not drop it.

## Touch-set & Test Plan

| File                                    | Why                                      |
| --------------------------------------- | ---------------------------------------- |
| `src/photo/assetSources.ts`             | retain signal (+test)                    |
| `src/photo/assetSources.test.ts`        | signal                                   |
| `src/editor/relink/autoDetect.ts`       | detect on retain (+test)                 |
| `src/editor/relink/autoDetect.test.ts`  | mark clears                              |
| `src/editor/thumbCache.ts`              | wait for File                            |
| `src/photo/assetPool.ts`                | `askThumbDecode`                         |
| `src/editor/thumbMissDecode.ts`         | tile asks (+test)                        |
| `src/editor/thumbMissDecode.test.ts`    | ask, failure, wait                       |
| `src/editor/importPhotos.ts`            | keep during making (+test)               |
| `src/editor/importPhotos.test.ts`       | making keeps                             |
| `e2e/polka-import-hidden-files.spec.ts` | folder change paints, broken `not added` |

- Reuse: `enqueueDeferredLazy`, `ensureThumb`, `syncRelinkAutoDetect`, `pixelsAt`.
- Tests: unit above; regrant / reload-read 20× under load.
