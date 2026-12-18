## Decisions

1. `DesignHost` gives the kit `Layers` the page's own box on a single page (`size` = half the pair's `spreadBox`), placed in a `po-design-page` holder that stands on its side of the pair box (`margin-left` = one page for page 1). `TableArea` keeps the pair box, so camera, Fit and zoom are the spread's.
2. `.pk-design-paper` is then the page, so every px/mm reader of its rect (press, move, size, draw, text) is right with no edit; `layerFrames` fractions match `size`.
3. `Paper` gets `alone`: it draws the page at its own width with no side margin (its px per mm still from the pair `width`).
4. Carried copies (`SelectLayer` `CarriedCopies`) ask `usePaper` with the pair's width on a single page, so the copy's picture keeps the paper's scale.
5. Guides go by the spread's own box: `guideList` `at = offsetMm / spreadMm.w`, `offsetAt` reads from the over-layer's left edge with `box.width / spreadMm.w`; `pairMm` / `shiftMm` go. A pair is unchanged.
6. Kit `Layers` names the paper `Page N` when `pages` is one number. `docs/design.md` tokens: none new.

## Touch-set & Test Plan

- Files: `src/polka/editor/design/DesignHost.tsx`, `src/polka/editor/paper/Paper.tsx`, `src/polka/editor/design/select/SelectLayer.tsx`, `src/polka/editor/design/guides/guideList.ts`, `src/polka/editor/design/guides/useGuides.ts`, `uikit/src/design/DesignSurface/Layers.tsx`; tests `src/polka/editor/design/DesignHost.test.tsx` (new), `guideList.test.ts`, `useGuides.test.ts`, `e2e/polka-design-single-page.spec.ts` (new).
- Reuse: `sideOf` (`paper/usePaper.ts`), `spreadBox` (`frame/place.ts`), `openProduct`-style setup from `e2e/polka-table-fit.spec.ts`.
- Tests: unit — single page `size`/holder/`Page N` name, pair unchanged; guides on the page box. e2e — page 1 and last page at 1440 × 900: paper box, frame == handles, picks, carry 60/30; pair pinned by `polka-table-fit` M322.
