# demo-book-frame

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-book-frame
Status: done

Item B3 of stage `rd-demo-book` (Designer Spec `shared/design/rd-demo-book/spec.md` §4, §5, §6 B3; hand-off `rd-demo-book.md`, Q-42). Kit only, new tree (`uikit/next/src/frame`); stacks on `demo-book-flip` (B2). rd-frame's pages show the book `Thailand, summer 2026`.

## Scope

- [x] Frame demo state on the book: `SAMPLE_PHOTOS` = 91 (from `sample/`), the history's first title is the folder `Thailand 2026`, `Place 88 photos`; `TRAY_FOLDERS` starts with the book's folder; the making's reading row starts at `76 of 91` (15 to go, as before)
- [x] editor-shell-filmstrip scenarios on the book (R1/R2/R3 of Spec §4): reading `76 of 91`, checking `84 of 91`, the three unplaced 88, 89, 90 picked; notes name `88 of 91 placed`, `1 low-res`, `3 unplaced`, the R2 edits
- [x] `frame/PhotoBar/PhotoPiece.tsx`: the pieces are 02, 11 (the narrow one) and 08 of the book, photos with nobody in them, at 640, from the sample host
- [x] rd-frame's 10 specs `e2e/kit-next-frame-*.spec.ts` keep their checks with the book's values (title, `110 pages`, `7–8 / 110`, `88 of 91 placed`, the folder, file names `NN.webp`, the orders and boxes the book's words and ratios give)
- **Browser check:** `pnpm test:e2e:quiet e2e/kit-next-frame-` (88 of 89 pass on this branch; the other one, `A16 R10`, is the reader's check)
