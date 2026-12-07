# rd-cover-endpaper-photo

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-endpaper-photo
Status: done

## Scope

Redesign program stage `rd-cover`, item C10 (after C9 endpaper, C7 photo, B5 carry). Phase K: the new kit only
(`uikit/next/`). Spec: orch `shared/design/rd-cover/spec.md` (3 `EndpaperSheet` and cells rows, 4.5, 5 EP02,
EP03, EP05, EP06, EP08, 6 "C10:", 7 C10) and `rd-cover-2/spec.md` 4.10.1 (the endpaper photo's ring and bar
never light). Studio `34b`, `35` row 3; hand-off rd-cover 4.5, 4.6.

- [x] The endpaper sheet takes a tray photo carried over it (B5's carry): 3 px yellow outline 3 px out, the status
      line `Drop on the endpaper to lay the photo across it`; the drop lays the photo across the sheet.
- [x] The photo fills the 1384 × 519 sheet at (28, 132), `object-fit: cover` at its focus point, under the fold;
      a click selects it: 2 px ink ring around the sheet and the `PhotoBar` without `Caption` at (566, 144), ink on
      a book of any colour; Zoom, a drag and Rotate crop it, Esc lets it go.
- [x] `Remove` (or Del) gives the plain endpaper back with the toast `Photo removed from the endpaper` `Undo`;
      `Undo` restores the photo.
- [x] Switch `Same on back endpaper` on: a photo dropped on either lands on both, the back shows the front's;
      off: each side its own. The whole book's endpaper cells show the photo (both while on, one when off).
- [x] Scenarios EP02, EP03, EP05, EP06, EP08 in `cover/scenarios/endpapers/`.
- **Browser check:** `e2e/kit-next-cover-endpaper-photo.spec.ts` on `#/full/endpapers` at 1440 × 900: the
  numbers above (±0.5 px), the carry, Remove and Undo, the cells, and one paint check of the photo on the sheet
  and in the cells.

## Done when

- `e2e/kit-next-cover-endpaper-photo.spec.ts` green with the Spec's numbers; `kit-next-cover-*`, `kit-next-book-*`
  and `kit-next-pages` specs still green.
