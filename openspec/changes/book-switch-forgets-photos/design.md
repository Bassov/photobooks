## Decisions

1. **Key by book, not clear.** `assetSources.ts` holds an asset scope (the open book's id, bound by `thumbCache.ts`). Session files, hot thumbs and tier caches are keyed by scope + id, so a return to a book finds them hot.
2. **Scope change.** `noteAssetScope()` runs on each book-store publish and before a new read starts. Its listeners abort the left book's reads, drop `tierDisplay`'s shown pictures, and wake mounted readers in a microtask.
3. **Export / Publish / Print.** `readSource` uses the session file only for the open book's own record (same `sourceRootId` + `relativePath`).
4. **Stored cache.** Disk keys hash a random per-folder root id, so books never share one; only the in-memory copy by plain id (`putCached*ForHash`) needed scoping.

## Touch-set & Test Plan

| File                                        | Why                                        |
| ------------------------------------------- | ------------------------------------------ |
| `src/photo/assetSources.ts`                 | scope, files per book                      |
| `src/photo/tierCache.ts`                    | scoped keys                                |
| `src/editor/thumbCache.ts`                  | binds scope, scoped entries                |
| `src/editor/tierDisplay.ts`                 | drops shown pictures                       |
| `src/editor/export/startExportSite.ts`      | `readSource`                               |
| `src/editor/bookSwitchState.test.ts`        | shared-id switch                           |
| `src/editor/export/startExportSite.test.ts` | other book's record                        |
| `src/editor/ConnectedSpreadView.test.tsx`   | retains after its book opens               |
| `e2e/polka-book-switch-photos.spec.ts`      | tiles + PDF pixels, folder readable / gone |

- Reuse: `openBookFromLibrary`, `pdf-pages.mjs`, `pixelsAt`.
- Tests: unit and e2e above; perf gates in CI.
