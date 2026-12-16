## Proposal

Roadmap: `docs/roadmap/P5/polka-whole-book-carry.md` (UI ref kit `spread-list-panel` "Spread carried").

### Scope out

- P11d: single-page cells, the ends' status sentences.
- The status line's sentence for a pointer move (the drop's toast with `Undo` is in, as the kit's).

### Delta / Risk

- The kit's `useSpreadCarry`, `gapAt`, `CarriedSpread` are closed to the door: the product carries its own hook and a stand-in; door lines go in the PR body.
- Ends: page 1, last page lift nothing. Happy: carry, drop, one Undo. No page-level scroll; scrolling stays inside `section.pk-flatplan`.
