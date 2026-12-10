# demo-photo-panel

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-photo-panel
Status: done

## Scope

- [ ] Owner demo fix (rd-design 4.7 `PhotoSection`; kit only, `uikit/next/`): in `#/demo` Design the photo panel's
      Zoom, `Fill` / `Fit`, `Reset crop`, `Remove from frame` and Caption reach the frame's photo on the page, not only
      the panel's own state. Straighten, turn, flip and Adjust stay the panel's own (a Designer run decides them).
- [ ] `PhotoSection` reads Fill / Fit and Zoom from props when given and reports changes (`onFit`, `onZoom`,
      `onResetCrop`); `FramePanel` takes Design's crops (`useCrop`), Fill / Fit and captions, and `onRemove` (one
      Undo step); `DesignSurface` paints Fit (`Slot` `fit="contain"`, default `cover`) and the captions under the
      photo as `SpreadPaper` prints them.
- **Done when:** `e2e/kit-next-demo-fix-photo-panel.spec.ts` in `#/demo` Design on pages 7–8's hero: Zoom 100 → 150
  grows the painted photo 1.5× and changes its pixels, `Reset crop` gives it back; `Fit` changes the painted pixels,
  `Fill` restores them; `Remove from frame` leaves the slot empty and the panel `Empty frame`; a Caption typed is
  painted under the hero.
- **Browser check:** `/uikit/next/#/demo?scenario=Design`: click the hero, drag Zoom, press Fit / Fill, Reset crop,
  type a caption, Remove from frame; Ctrl Z puts the photo back.
