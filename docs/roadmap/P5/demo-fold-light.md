# demo-fold-light

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-fold-light
Status: done

The fold reads on a dark photo as on a light one (Designer Spec demo-behaviour item B2, §1 "Fold", §3.5). Today
`.pk-spread-gutter` is ink only: the step at the fold on a dark photo is 5.7 luminance levels vs 28.5 on a light one.

## Scope

- [ ] `uikit/next/src/book/SpreadPaper/SpreadPaper.css` `.pk-spread-gutter`: one white light layer (Spec §3.5) in front
      of the unchanged ink gradient; box and z-index unchanged. Every other CSS copy of the gradient in
      `uikit/next/src/**/*.css` gets the same layer (the site's reader `shelf/site/**` stays); inline `.tsx` copies stay.
- [ ] Pin: `e2e/kit-next-book-paper.spec.ts` `GUTTER` reads the two-layer gradient.
- [ ] New `e2e/kit-next-demo-fix-fold.spec.ts` (< 250 lines), `#/demo` Design at 1440 × 900: with a dark and a light
      fixture under the fold, `|L(fold) − L(fold + 5 px)|` ≥ 20 on both (pixels of a clipped screenshot); on bare
      paper the pixel 5 px right of the fold differs from main's gradient by ≤ 3 levels.
- **Browser check:** `#/demo` › Design: the fold shows a faint light edge on its right over a dark photo; white paper
  looks unchanged.
