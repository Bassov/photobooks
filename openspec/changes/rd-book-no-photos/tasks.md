## Implementation

- [ ] 1. `NoPhotosScreen` (`.tsx`, `.css`): 01g's words for both folders, no prints
- [ ] 2. `book/demo/NoPhotosDemo.tsx`: the screen in Start's root; the whole book with the plain toast
- [ ] 3. Scenarios BM05–BM07 under `book/scenarios/book-making/`
- [ ] 4. `e2e/kit-next-book-no-photos.spec.ts`; B1's manifest pin moves to `Missing files`

## Manual test scenarios

1. `/uikit/next/#/full/book-making?scenario=No%20photos` at 1440 × 900: Start's bar, the blank book without prints, 01g's words, yellow `Choose a folder…`, `Back to your books` under it.
2. `No photos: empty folder`: line `The folder is empty.`, no HEIC sentence.
3. `Empty folder for a book with photos`: the whole book in the editor frame and the toast `No photos in Scans. The book keeps 2026-02 Oahu.`
