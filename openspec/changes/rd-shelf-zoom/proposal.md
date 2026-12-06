## Proposal

Roadmap: `docs/roadmap/P5/rd-shelf-zoom.md` (scope / Done when / Browser check). UI ref: spec `rd-shelf` §3, §4.5, §6 RD05 / RD14.

### Scope out

- The Preview's form (H10); no interface size (D8); no double click zoom.
- Old kit and prod untouched.

### Delta / Risk

- UI: happy RD05 `Zoomed 2×`; empty: end card / All pages refuse zoom; interact: Ctrl wheel zoom, drag pan. No page scroll; `.ps-rd-area` clips the book.
- Risk: zoom listeners must run before the reader's turn drag, or a zoomed click turns the page.
