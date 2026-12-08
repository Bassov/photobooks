# rd-cover-r71-missing-count

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-r71-missing-count
Status: done

## Scope

Round 71 of `rd-cover` (Designer parity p3 2026-12-08), kit only (`uikit/next/`). M232: the cover's missing file
is counted among the book's missing files (rd-cover 4.2, rd-cover-3 4.1, rd-book 4.8).

- [ ] With the cover's `photoState: "missing"` the tray's line carries the missing link with the cover counted
      (added to the frames' count; `1 missing` when only the cover's file is gone), in the whole book and on the
      Cover screen.
- [ ] The missing-files review lists the cover's file as a row with `cover` where `pages 1–2` stands (11.5 px,
      `--ink-2`).
- [ ] A book with no missing cover file shows the same count as before.
- **Done when:** `e2e/kit-next-cover-r71-missing-count.spec.ts` (1440×900) is green, with the tray link checked
  by paint, and the changed `kit-next-cover-*` / `kit-next-book-*` specs are green.
- **Browser check:** `#/full/cover-editor?scenario=Whole book: cover photo missing`: `1 missing` in the tray's
  line; a click opens the review with the `cover` row.
