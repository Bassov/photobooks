## Decisions

1. Re-grant: `TrayHost` passes the kit Tray's `withheld` (kit `TrayNotice` + `TrayNoticeButton`, `why="ask"`) while `photoAccessPhase` is `permission-required`; the button calls `projectSession.regrantPhotoFolder` (read permission on the stored handle; nothing new is asked or stored). `TrayNotice` enters through the `kitBook` door; its optional `onPress` spreads in for the app's `exactOptionalPropertyTypes`.
2. Folder check: `useTrayRun` maps the running `FolderRescanProgress` (either phase) to the kit's `TrayRun` `check`; a folder read and the making come first.
3. The folder not kept: `tableStatus` shows `PHOTO_FOLDER_NOT_REMEMBERED_STATUS` on the table's status line.
4. Specs drive Polka by role/class on OPFS folders behind the folder dialog's double (`e2e/fixtures/polkaImport.ts`, new); paint is read from clipped screenshots (`paintProbe.pixelsAt`).

## Touch-set & Test Plan

| File                                       | Why                                     |
| ------------------------------------------ | --------------------------------------- |
| `src/polka/editor/tray/TrayHost.tsx`       | withheld notice + re-grant              |
| `src/polka/editor/tray/useTrayRun.ts`      | folder check row                        |
| `src/polka/editor/frame/status.ts`         | folder-not-kept sentence                |
| `src/polka/kitBook.ts`                     | door line for TrayNotice                |
| `scripts/polka-tree.doors.mjs`             | door list entry                         |
| `uikit/src/book/TrayNotice/TrayNotice.tsx` | optional onPress under strict tsc       |
| `src/polka/editor/tray/TrayHost.test.tsx`  | unit                                    |
| `src/polka/editor/tray/useTrayRun.test.ts` | unit                                    |
| `src/polka/editor/frame/status.test.ts`    | unit                                    |
| `src/polka/kitBook.test.ts`                | door count                              |
| `e2e/fixtures/polkaImport.ts`              | shared helper (new)                     |
| `e2e/polka-import-regrant.spec.ts`         | photo-folder-regrant                    |
| `e2e/polka-import-reopen-rescan.spec.ts`   | photo-id-reopen-rescan                  |
| `e2e/polka-import-root-persist.spec.ts`    | import-relink-stall                     |
| `e2e/polka-import-derivatives.spec.ts`     | image-derivatives                       |
| `e2e/polka-import-hidden-files.spec.ts`    | filmstrip-appledouble-skip              |
| `e2e/polka-import-orientation.spec.ts`     | photo-orientation                       |
| `e2e/polka-missing-files.spec.ts`          | missing-assets-relink frame-budget gate |

- Reuse: kit `TrayNotice`, `TrayRun.check`, `regrantPhotoFolder`, `setFolderRescanProgressForTests`.
- Tests: unit for each src change; e2e above, each broken on purpose once (PR body).
