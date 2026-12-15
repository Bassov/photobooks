## Decisions

1. **Detection.** `reviewSlot()` returns a watcher running `installRelinkAutoDetect` once; the plan's `N missing`, the paper's ▲ and the tray count already read the relink store.
2. **Rows** (`missingRows`): `missing` assets in the book's order; a file on the cover is one row `cover` (X4), else `pages …` / `in no frame`.
3. **Open state** in `missingModel`; `TrayHost` takes it through `useMissingTray()`, `shows.ts` `missing` opens it.
4. **Check the folder again** = `rescanPhotoFolderNow()` + `detectMissingAssets`; **Look in another folder…** = read-only picker + `rescanRelinkFiles` (`stageRescanMatches`); **Relink** = `resolvePendingRelink`.
5. **Remove** = the asset's `unplace` ops plus `removeCoverPhoto`, one shared `historyKey` → one undo step.
6. UI: kit `MissingReview`, `MissRow`, `Tray`; no new tokens. Skill `ui-review` before push.

## Touch-set & Test Plan

| File                                            | Why              |
| ----------------------------------------------- | ---------------- |
| `src/polka/editor/missing/reviewSlot.tsx`       | watcher          |
| `src/polka/editor/missing/missingModel.ts`      | rows, store, ops |
| `src/polka/editor/missing/missingModel.test.ts` | unit             |
| `src/polka/editor/missing/ReviewHost.tsx`       | kit host         |
| `src/polka/editor/missing/ReviewHost.test.tsx`  | unit             |
| `src/polka/editor/tray/TrayHost.tsx`            | link → review    |
| `src/polka/finish/shows.ts`                     | `missing` line   |
| `src/polka/finish/shows.test.ts`                | line test        |
| `e2e/polka-missing-files.spec.ts`               | X1–X5            |

e2e: empty (no link), happy (review "02", paint), interact (Check again, other folder, Remove), list scroll inside the popover.
