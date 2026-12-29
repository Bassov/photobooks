## Decisions

1. `storeThumb` keeps the blob with `url: ''`; `getThumbUrl` makes the URL on its first read and returns the same string for the entry until it is released, so `useSyncExternalStore` snapshots stay stable.
2. Release is deferred, never inside a render or an unsubscribe: a URL read with no listener, a last unsubscribe and a book switch put the entry on a release list; a timer sweep (1 s) releases each listed URL whose asset has no listener (or whose book is not open) and that no element in the document references (`isObjectUrlReferenced`, new export of `src/lib/objectUrlRevoke.ts`); a referenced one waits for the next sweep. Readers without a subscription (making, carry ghost) keep their URL while their `<img>` shows it. Eviction, replace and reset revoke as before (`revokeObjectUrlWhenUnused`).
3. The tray's sections render rows through React Aria `<Collection items={part} dependencies={…}>`, so a row is cached per photo object; `readingStrip` keeps an unplaced, not-missing photo as it is.

## Touch-set & Test Plan

| File                                 | Why                                                                                 |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| `src/editor/thumbCache.ts`           | lazy URL, release sweep, `urls` stat                                                |
| `src/editor/thumbCache.test.ts`      | 1,000 stored none drawn: 0 URLs; scroll through: live URLs bounded; stable snapshot |
| `src/lib/objectUrlRevoke.ts`         | export `isObjectUrlReferenced`                                                      |
| `uikit/src/frame/Tray/TrayTiles.tsx` | `Collection` with dependencies                                                      |
| `uikit/src/frame/Tray/trayModel.ts`  | `readingStrip` keeps identity                                                       |
| `uikit/src/frame/Tray/Tray.test.ts`  | readingStrip identity                                                               |
| `e2e/polka-thumb-urls.spec.ts`       | scroll there and back through 1,000: no tile stays empty (paint)                    |

- Reuse: `revokeObjectUrlWhenUnused`, `blobReferences` scan; existing tray keyboard/selection e2e.
- Tests: unit as above; e2e paint check via `e2e/fixtures/paintProbe.ts`.
