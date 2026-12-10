# demo-photo-move

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-photo-move
Status: done

## Scope

- [ ] Owner demo fix (Designer `demo-behaviour` spec 3.1, 3.2, B1; kit only, `uikit/next/`): in `#/demo` a photo at
      any zoom moves inside its frame: a drag first uses the room the zoom gives, then moves the photo's focus point
      over the cover slack. A wheel over the selected photo in Arrange zooms it; a double click on the photo bar's
      Zoom returns it to 100 %.
- [ ] `Crop` gains optional `focus`, `straighten`, `flipH`, `flipV`, `adjust` (absent = today's drawing);
      `clampCrop` keeps them; `SlotPhoto` draws them; new pure `panned`, `wheelZoom`; Arrange's `PhotoInFrame` and
      Design's `dragged` / `CropBox` use them.
- **Done when:** `e2e/kit-next-demo-fix-photo-move.spec.ts` in `#/demo` at 1440×900, Arrange and Design: a photo at
  100 % dragged 60 px along its slack axis changes the frame's middle pixels and `object-position`, the frame's
  corners never show the page, the other axis changes nothing; a wheel changes the bar's Zoom; a double click on the
  bar's Zoom reads 100 %. Unit tests in `PhotoInFrame.test.ts` for `clampCrop`, `panned`, `wheelZoom`.
- **Browser check:** `/uikit/next/#/demo?scenario=Spread`: click a landscape photo in a near-square frame, drag it
  sideways at 100 %, wheel over it, double click the bar's Zoom; `?scenario=Design`: double click the hero, drag it.
