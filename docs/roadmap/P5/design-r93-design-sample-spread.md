# design-r93-design-sample-spread

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r93-design-sample-spread
Status: done

## Scope

- [x] Round 93 M277 (hand-off C2): drop `uikit/src/design/demo/more78.ts` (four frames laid over photos 05 / 06 on
      pages 7–8, the sample Title across a photo on 81 of 93 Design scenarios). A scenario that needs the book's two
      frames or fewer shows pages 7–8 as the book has them; one that needs more frames, a text frame or an empty frame
      starts `arranged`, from the six-frame spread Arrange shows (Spread: hero, two photos under it, the Title, an empty
      frame, a tall photo). No start frame overlaps another unless the scenario is about overlap; guides and snap samples
      move to that spread's edges one for one. Kit only (`uikit/src/design/**`, `e2e/kit-next-design-*`).
- **Done when:** an e2e walks all Design scenarios and finds no frame box over another at the start (bar the named
  overlap scenario) and the Title over no photo; the existing `kit-next-design-*` pins moved with the change, not
  loosened.
- **Browser check:** `/uikit/#/full/frame-selection-handles?scenario=Three frames` — six frames side by side, the
  Title on page 8 over paper only; `?scenario=Frame selected` — pages 7–8 as the book has them (05, 06).
