## Decisions

1. `walkAssetDirectory` takes optional hooks (first photo at name time, portions of walked entries); the worker answers a portioned request with `first`, `portion` messages and an empty final list (no second clone). The listing waits at the first photo until the page sends `resume` (book made, or the making ended), so the book is written without the walk's OPFS traffic; portions carry names, sizes and times, no `File`. `FsaAssetSource.scanRootInPortions` wraps it.
2. One predicate, `isImportablePhotoPath` (new `src/assets/importablePhoto.ts`, pure, reuses `src/photo` path checks; `assets → photo` is allowed by dependency-cruiser), is the walk's first-photo test and `noPhotosIn`'s.
3. `makeBookFromFolder` races the first photo against the walk's end: first → book made, editor open; end without one → today's answer, nothing written.
4. The read takes portions in `bookFromFolder.ts` (enqueue, then `importScannedEntriesInBatches` per portion); its progress is re-based so the total is photos found so far and never falls; index persisted and the mark ended only after the walk ends.
5. Security / permission: no new permission; the same handle and `stillOpen` guard; a walk failing mid-way (access withdrawn) says `Could not read photo folder` and keeps the mark (reload reads on).
6. Start's looking line: kit `LookingLine` on `SmallLine`; the tray's "so far" count: kit `readingCount` (Tray is off limits; wiring is a Follow-up).

## Touch-set & Test Plan

- `src/assets/{scanWalk,scan.worker,scanClient,importablePhoto}.ts`, `fsa/fsaAssetSource.ts`; `src/editor/session/bookFromFolder.ts`; `src/polka/start/{useMakeBook.ts,BooksScreen.tsx,FirstRunScreen.tsx}`, `src/polka/kitStart.ts` (export); `uikit/src/start/{LookingLine,demo,scenarios}`, `uikit/src/frame/TrayReading/`.
- Unit: walk hooks; worker / client messages and fallback; making: never-ending walk after its first photo → editor open (fails on main), no photo → nothing written, same set, count never down, null progress swallowed until the end, failure mid-walk keeps the mark.
- e2e (big OPFS folder): editor before the walk ends, count rises only, same set; no-photo folder. Perf: `frame-budget gates`, 12,300 files, choice → editor ≤ 500 ms.
