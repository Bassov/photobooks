## Implementation

- [ ] 1. Walk hooks in `scanWalk.ts`, worker protocol, `scanDirectoryInPortions`, `FsaAssetSource.scanRootInPortions`, `isImportablePhotoPath` (unit: `scanWalk.test.ts`, `scanClient.test.ts`).
- [ ] 2. `makeBookFromFolder` makes the book at the first photo; the read takes portions with a never-falling count (unit: `bookFromFolder.test.ts`).
- [ ] 3. `useMakeBook.looking` and kit `LookingLine` on both Start screens; kit scenarios and `#/demo`.
- [ ] 4. Kit `readingCount` (tray line while the walk goes on).
- [ ] 5. e2e `polka-first-photo-open.spec.ts` (no photo, big folder).
- [ ] 6. Perf scenario (`frame-budget gates`, 12,300 files / 8,333 photos).

## Manual test scenarios

- Big folder (12,300 files / 8,333 photos): editor within 0.5 s, tray count only rises, set complete.
- No photo; one photo as the last of thousands of files; access withdrawn mid-walk.
