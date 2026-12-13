# design-r89-book-counts

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r89-book-counts
Status: done

## Scope

Round 89 of the redesign program (kit-only, `uikit/next/`), Designer parity rd-demo-book p2 (2026-12-13, NOT
PASS), tracker rows M270–M272; hand-off rd-demo-book 3 and 4.8. The tray's placed count follows the book and the
cover as they stand, from one source for every kit tray.

- [x] M270: `drag-place-replace` / `Empty frames` is pages 7–8 after `Remove` on page 8: 05 and one empty frame,
      `87 of 91 placed`, the cell `1 empty`, `Fill empty frames` on.
- [x] M271: `layouts-shuffle` / `Custom, 10 frames` (`Custom arrangement`): two frames filled (05, 06),
      `88 of 91 placed`.
- [x] M272: `Remove` on the cover's photo (`cover-editor` / `Photo selected`, `#/demo` Cover), `Photo removed`,
      `No photo`: `87 of 91 placed`, tile 91 unplaced. `book-settings` / `Pages taken away`: `87 of 91 placed`, tile
      87 unplaced, no low-res.
- **Browser check:** `/uikit/#/full/<feature>?scenario=…` for the scenarios above and `/uikit/#/demo` Cover: read
  the tray's head and the tiles.

## Done when

- The numbers above (placed count, empty frames, filled frames, pages) are pinned per scenario in
  `e2e/kit-next-r89-book-counts.spec.ts`; unit tests pin the placed count's one source.
