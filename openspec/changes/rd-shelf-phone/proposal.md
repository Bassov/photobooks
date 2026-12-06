## Proposal

Roadmap: `docs/roadmap/P5/rd-shelf-phone.md` (scope / Done when / Browser).

### Scope out

- The reader (H4), the long row and the map (H6, H7), one book and no books (H5).
- `uikit/src/**`, `src/**`, kit chrome, other `pages/rd-*.ts`.

### Delta / Risk

- UI: e2e locks SH10 / SH12 / SH13 rects and paint (happy), the thumb run along the strip (interact), SH19 no books (empty). No page-level H/V scroll and no scrollport: the strip moves by transform inside the clipped site box.
- Risk: `shelf.ts` is shared with H6; H3 lands first.
