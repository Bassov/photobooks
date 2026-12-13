# design-r87-demo-book-pic-pages

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r87-demo-book-pic-pages
Status: done

## Scope

Round 87, Musts M264 + M266 (rd-demo-book parity p1, kit-only): the pale extent of a selected photo appears with its
picture (hand-off rd-demo-book-1 4.2); Book settings carry the sample book's 110 pages (hand-off rd-demo-book 4.8).

- [ ] M264: a held (on its way) or failed picture draws no extent (count 0, nothing painted beside the frame),
      selected or not, in Arrange (`PhotoInFrame`) and Design's crop (`DesignSurface`); a loaded picture keeps it.
- [ ] M266: `Book settings`, `Page size list`, `A wrong number`, `Page numbers off`, `Print shop list`,
      `Shop not in this library` read `110` pages; `Pages taken away` goes 110 → 106; no `26 pages` in book-settings
      or cover-editor text; new checks in `e2e/kit-next-demo-book-r87-pic-pages.spec.ts`.
- **Browser check:** `/uikit/next/#/full/pasteboard-workspace?scenario=Photos did not load`: select 05, zoom 160,
  no pale extent; `#/full/book-settings?scenario=Book settings`: top bar `110 pages`, Pages field 110.
