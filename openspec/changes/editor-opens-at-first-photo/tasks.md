## Implementation

- [x] 1. Walk hooks in `scanWalk.ts`, worker protocol (`first` / `portion` / `resume`), `scanDirectoryInPortions`, `FsaAssetSource.scanRootInPortions`, `isImportablePhotoPath` (unit: `scanPortions.test.ts`, `scan.worker.test.ts`).
- [x] 2. `makeBookFromFolder` makes the book at the first photo; the read takes portions with a never-falling count (unit: `bookFromFolder.test.ts`).
- [x] 3. `useMakeBook.looking` and kit `LookingLine` on both Start screens; kit scenario A08 (`#/demo` folders give a photo at once: the line is shown in A08) (unit: `useMakeBook.test.ts`, `BooksScreen.test.tsx`, `FirstRunScreen.test.tsx`; e2e: `kit-start-looking-line.spec.ts`).
- [x] 4. Kit `readingCount` (tray line while the walk goes on; wiring into the Tray is a follow-up) (unit: `readingCount.test.ts`).
- [x] 5. e2e `polka-first-photo-open.spec.ts` (no photo, one photo last, big folder) and `kit-start-looking-line.spec.ts`.
- [x] 6. Perf scenario (`frame-budget gates`, 12,300 files / 8,333 photos) in `polka-first-photo-open.spec.ts`.

## Manual test scenarios

- Big folder (12,300 files / 8,333 photos), headless Chromium on OPFS: OK, editor usable 190 ms after the choice (645 ms at 4x CPU); the tray count went "0 of 1", "0 of 100", … and never down.
- 2,300 files / 1,500 photos: OK, the editor opened while the walk went on; the count only rose, peaked at 1,500 (photos, not files); all 1,500 distinct photos landed.
- No photo (2,000 files): OK, "No photos in Trip.", no book; Back returns to the first run's second step.
- One photo after 3,000 other files: OK, the book opens with that one photo.
- Access withdrawn mid-walk: not reproducible on OPFS headless; unit-tested (status "Could not read photo folder", the read's mark kept).
- Kit A08 "Looking for photos" (1440 × 900): OK, the line reads in one flow under the disabled button, announced as a status.
