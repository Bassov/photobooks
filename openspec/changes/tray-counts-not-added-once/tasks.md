## Implementation

- [x] 1. Kit: `LeftOutFile.photo` + `readCount`; the list's help counts the photos read (`useTrayRun.test.ts` "the list's count").
- [x] 2. Polka: `leftOutOf` names the tile; the folder check's remembered failures carry the asset id (`folderRescan.test.ts` "a placed known failure").
- [x] 3. A late HEIC failure reaches the list; the placeholder stays (`assetPool.test.ts` "deferred HEIC … after the batch", `importPhotos.test.ts`).
- [x] 4. T2 to today's behaviour: three files with reasons, "The other 9", the HEIC placeholder in the strip (`e2e/polka-tray.spec.ts`).

## Manual test scenarios

1. Make a book from a folder with 5 photos, a TIFF and a broken JPEG: "2 not added"; the list names both with reasons and says "The other 5 are in the tray."
   - OK (headless Chromium, throwaway spec on `e2e/fixtures/polkaImport.ts`): "2 files in Trip were not added The other 5 are in the tray. Not a photo format Polka reads scan.tiff Could not be read broken.jpg"; 6 tiles (broken.jpg keeps its tile while the making runs), counted 5.
