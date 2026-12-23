## Decisions

1. The count is the kit's: `readCount(photos, leftOut)`, the tiles that no listed file names. A `LeftOutFile` carries the tile it keeps (`photo`, the import error's `assetId`), so the kit leaves it out without matching by name (two folders may hold the same name).
2. Each way gives its error the asset id: a decode failure already has it (first making, folder change); the folder check's remembered failures (access given back, check for new photos) now look up the book's asset by root + path.
3. HEIC failures go through `onError` like the others; `importPhotos` keeps the HEIC tile and reports it. A failure already in the batch result is reported once (`runChromeImport` dedupes by id).

## Touch-set & Test Plan

| File                                       | Why                                                     |
| ------------------------------------------ | ------------------------------------------------------- |
| `uikit/src/frame/Tray/trayModel.ts`        | `LeftOutFile.photo`, `readCount`                        |
| `uikit/src/frame/Tray/Tray.tsx`            | the list's help uses `readCount`                        |
| `src/polka/editor/tray/useTrayRun.ts`      | `leftOutOf` maps `assetId` → `photo`                    |
| `src/editor/photoRootSession.ts`           | remembered failures carry the asset id                  |
| `src/photo/assetPool.ts`                   | HEIC failure reaches `onError` (#1445's file: one line) |
| `src/editor/importPhotos.ts`               | keep the HEIC tile, report its failure                  |
| `src/polka/editor/tray/useTrayRun.test.ts` | the count for the four ways                             |
| `src/editor/folderRescan.test.ts`          | a placed remembered failure names its asset             |
| `src/photo/assetPool.test.ts`              | HEIC `onError`, also after the batch                    |
| `src/editor/importPhotos.test.ts`          | HEIC placeholder kept and reported                      |
| `e2e/polka-tray.spec.ts`                   | T2: three files named, the other 9                      |

- Reuse: `ImportFileError.assetId`.
- Tests: as above; `polka-import-errors.spec.ts:93` unchanged.
