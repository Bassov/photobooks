# rd-book-no-photos

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-no-photos
Status: done

## Scope

Redesign program stage `rd-book`, item B19 (Owner 2026-12-05): a folder with no photos, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` (4.2, `01g`) and the Designer spec `rd-book` (§3 row NoPhotosScreen, §5 BM05–BM07, §6 B19, §7 B19). Owner decisions D8 (no interface size), D9 and D10 (D10.7: not an empty book but "the folder has no photos"). The making itself (BM01–BM04) is B17 / B18, not here.

- [x] `book/NoPhotosScreen/` (`.tsx`, `.css`): rd-start's allow screen (`FirstRun`, one step, `SampleLine` flush) with 01g's words and no loose prints: h1 `No photos in <folder>.`; line `The folder is empty.` or `Polka found N files in the folder, and none of them is a photo it can open.`; title `Choose another folder`; text with the HEIC sentence when HEIC files are there; yellow `Choose a folder…` with the folder mark; the link `Back to your books`; the facts line under the book
- [x] `book/demo/NoPhotosDemo.tsx`: the screen inside Start's root (`StartScreen`, `StartBar`), no editor frame; `Choose a folder…` goes to the making as Start's does, the link to the books; the whole book with the plain toast `No photos in Scans. The book keeps 2026-02 Oahu.` for a book that keeps its folder
- [x] Scenarios BM05 `No photos` (14 files, 12 HEIC), BM06 `No photos: empty folder`, BM07 `Empty folder for a book with photos` (`book-making`), built through the glob of `book/scenarios.ts`; `pages/rd-book.ts` untouched
- [x] `e2e/kit-next-book-no-photos.spec.ts`; B1's manifest check takes `Missing files` as its unbuilt feature (`The book is made` is built now)
- **Browser check:** `/uikit/next/#/full/book-making?scenario=No%20photos` at 1440 × 900: Start's bar (logo, "…"), the blank book without prints, the two pages' words, the yellow button 176 × 40, the link 22 px under it; `No photos: empty folder` says `The folder is empty.`; `Empty folder for a book with photos`: the whole book in the frame and the toast
- **Done when:** `e2e/kit-next-book-no-photos.spec.ts` green (BM05–BM07) at 1440 × 900: h1 800 36 at 227.19, 342.25; line 16 `--ink-2` 340 wide; title 600 16 at 792.8, 316.88; text 13.5 `--ink-2` 320 wide; button 176 × 40 at 792.8, 433.13, yellow; link 22 px under it; facts 404 wide; no prints, no editor bar (by paint); the toast painted above the tray; sizes ≤ 0.5 px, colours exact; `pages/rd-book.ts` untouched; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
