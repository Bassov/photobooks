## Decisions

1. **The book remembers a relink folder through its photos.** Relink writes the picked handle to the source-root IndexedDB store under the run's `relink-<uuid>` root id. The relinked assets already carry that `sourceRootId` in `book.json`. No new record and no schema change. Look in another folder… stores nothing; only Relink does.
2. **Open.** After the photo folder's restore, `restorePhotoFolderForActiveBook` takes each distinct `relink-` root of the gallery's assets. If `queryPermission` is granted, it registers an FSA source and resolves each asset by `relativePath`. It retains the File only when size and mtime match, because a mismatch must not substitute another file. A handle that is gone, or a file that cannot be read, leaves the photo missing, so the missing count stays right. A cut book switch stops the run.
3. **Withheld.** A `prompt` relink root joins a withheld set. Its photos are not missing. The snapshot phase is `permission-required` while the photo folder or any relink folder is withheld. The one Allow access control (`regrantPhotoFolder`) asks for the photo folder first, then each withheld relink folder, so Chrome asks once per folder. A refusal keeps the folder withheld and sets the refused flag, and nothing after it is asked. No new UI.
4. **Inference and Change.** `inferSourceRootFromAssets` skips `relink-` roots, so a relink folder never becomes the photo folder or gets its whole content imported. Change photo folder… drops only the photo folder. Relinked photos keep their folder.

## Touch-set & Test Plan

| File                                      | Why                                                               |
| ----------------------------------------- | ----------------------------------------------------------------- |
| `src/editor/photoRootSession.ts`          | remember/restore/withhold/regrant relink roots (not lines 60–115) |
| `src/editor/photoRootSession.test.ts`     | unit: restore granted/gone/mismatch/prompt, regrant both, refused |
| `src/editor/relink/rescan.ts`             | carry the picked directory to Relink; remember it                 |
| `src/editor/relink/rescan.test.ts`        | Relink remembers the folder                                       |
| `src/editor/relink/detect.ts`             | withheld relink roots are not missing                             |
| `src/editor/relink/autoDetect.ts`         | detect key follows the withheld set                               |
| `src/polka/editor/missing/ReviewHost.tsx` | pass the picked directory                                         |
| `openspec/specs/editor-shell/spec.md`     | via this change's delta at archive                                |
| `e2e/polka-missing-files.spec.ts`         | X3 + reload; X7 second folder gone → 1 missing                    |

- Not touched: `apply.ts` already patches the relink `sourceRootId` onto the asset, and the book saves it. `browserSourceRootHandles.ts` already stores any root id.
- Reuse: `rememberSourceRootHandle`/`recallSourceRootHandle`/`peekSourceRootHandle`, `createFsaAssetSource`, `retainAssetSource`, `mapWithConcurrency`.
- Tests: unit as above. e2e X3 reloads and checks the relinked frame paints (no ▲, `pixelsAt`). X7 relinks from two folders, removes one, reloads, and expects "1 missing". Both are proved red with the fix reverted (`git revert -n`).
