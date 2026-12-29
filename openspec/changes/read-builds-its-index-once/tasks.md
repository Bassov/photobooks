## Implementation

- [x] 1. `createImportReadIndex` (`src/editor/importPhotos.ts`): the path and duplicate indexes built once per read, extended as gallery ids land, built again after a removal or a gallery that lost or reordered ids; `importPhotoFiles` takes it as `readIndex` (`src/editor/folderReadIndex.test.ts`: 160 photos, each index built once).
- [x] 2. `importScannedEntriesInBatches` (`src/editor/photoRootSession.ts`) uses the walk's `File` while it still reads, else resolves the path again (`folderReadIndex.test.ts`: no path resolved again; a changed file resolved and paired with its row; a gone file left out).
- [x] 3. Same results as before for duplicates and removed photos (`folderReadIndex.test.ts`), and for a read taken over mid-way (`src/editor/session/changeFolderMidRead.test.ts`, its File seam now covers the walk's Files).

## Manual test scenarios

N/A: no interface change (task Browser check: N/A). The scaling is measured in the PR body.
