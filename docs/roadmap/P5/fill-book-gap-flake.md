# fill-book-gap-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fill-book-gap-flake
Status: done

## Scope

- [x] Cause: right after a folder import, a late ` · N low-res` count widened the filmstrip head row while the import status still showed; the row overflowed for a frame and flex-shrank every chip (Fill book 87 → 81.9 px), so two separate box reads in `e2e/fill-book.spec.ts` could straddle that frame (gap 6.98 in CI #1013, #1023).
- [x] Fix: the count and the chip group in `.editor-dock-head` do not shrink (`shrink-0`, count `whitespace-nowrap`); only the transient status (min-width 0, ellipsis) gives way, so the chips sit in their final place in every frame.
- [x] Unit: `src/editor/FilmstripDock.test.tsx` pins `shrink-0` on the count and the chip group.
- [x] e2e: the throttled "dock head stays put" test samples the Fill book / Unplaced / Sort rects every frame during the import and expects one distinct layout (fails on the old code with the squeezed frame).
- [x] `e2e/fill-book.spec.ts` passes `--repeat-each=40`, gap check unchanged (8 px, precision 0).
- **Browser check:** 4× CPU throttle, import 12 photos: the head chips never move or narrow while "Importing N / 12…" shows.
