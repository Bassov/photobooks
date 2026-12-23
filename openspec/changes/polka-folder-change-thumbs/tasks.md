## Implementation

- [x] 1. Retain signal in `assetSources.ts`; relink auto-detect re-runs on it (`autoDetect.test.ts` "clears a missing mark when its File attaches").
- [x] 2. Thumb miss with no File asks again on retain (`thumbMissDecode.test.ts` "asks again once the File is retained", "forgets the miss").
- [x] 3. `askThumbDecode`: a tile's ask runs a deferred decode for its owner; later decodes do not defer (`thumbMissDecode.test.ts` "runs the import decode deferred", "the import hears the failure", "is not deferred").
- [x] 4. A making under way keeps a failed photo (`importPhotos.test.ts` "while a making that places it runs").
- [x] 5. e2e: change of photo folder paints every new photo, decodes its JPEG, lists the broken JPEG `not added` (`polka-import-hidden-files.spec.ts`).

## Manual test scenarios

1. Change the photo folder of a book with photos: the new tiles show pictures within a few seconds; a broken JPEG is listed under `N not added`. OK — `polka-import-hidden-files.spec.ts` "a change of photo folder paints every new photo" (pixel probe per tile), 20/20 at 4 workers.
2. Reload a book whose folder asks again, press `Allow access to Trip`: every tile shows its picture, none stands missing. OK — `polka-import-regrant.spec.ts:64`, 20/20 at 1 and at 4 workers.
