# rd-cover-r74-missing-file

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-r74-missing-file
Status: done

## Scope

Round 74 of `rd-cover` (Designer parity p4 2026-12-08), kit only (`uikit/next/`). M237: the cover's missing file is
the file's, not the cover's (rd-book 4.8, 4.9; rd-cover 4.2; rd-cover-3 4.4). The cover's photo (07) also stands in
a frame on pages 7–8.

- [ ] While the cover's file is missing, every frame holding it is the missing frame and its label reads `7–8`
      ▲ `1 missing` `1 empty`; the tray stays `1 missing`; the review keeps one row, `cover`.
- [ ] The `cover` row's cross asks `Remove this photo from the book?` / `It is in a frame on pages 7–8. That frame
will be empty. The file stays in 2026-02 Oahu.`; `Remove photo` takes the tile out (38 → 37), empties the
      frame (`2 empty`) and bares the cover. Same on the Cover screen (`File missing`).
- [ ] `Relink 1 photo` brings the photo back on the cover and in the frame.
- **Done when:** `e2e/kit-next-cover-r74-missing-file.spec.ts` (1440×900) is green for `Whole book: cover photo
missing`, `Whole book: font missing, photo missing` and `File missing`, with the frame checked by paint, and the
  changed `kit-next-cover-*` / `kit-next-book-*` specs are green.
- **Browser check:** `#/full/cover-editor?scenario=Whole book: cover photo missing`: the 7–8 frame shows the
  missing triangle; the review's cross asks first.
