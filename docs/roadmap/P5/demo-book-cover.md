# demo-book-cover

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-book-cover
Status: done

## Scope

B7 of stage `rd-demo-book` (Designer Spec `rd-demo-book` 4 and 6; kit only, `uikit/next/src`), stacked on B2
(`demo-book-flip`).

- [x] rd-cover's pages (cover-editor, endpapers, book-settings) show the Thailand book: the cover's front and an
      endpaper draw the sample host's picture at 1600 (`91-1600.webp`, Spec check 6), the carried and endpaper photo
      is the tray's unplaced 88, the back's typed draft is the sample book's back without its last word.
- [x] The 26 `e2e/kit-next-cover-*.spec.ts` specs keep their checks with the book's values (Spec 4 R1/R2).
- **Browser check:** `#/full/cover-editor?scenario=Cover` shows photo 91 on the front, `#324249` cloth, `Spine 30 mm
for 110 pages`; `#/full/endpapers?scenario=With%20a%20photo` lays 88 across the sheet.
