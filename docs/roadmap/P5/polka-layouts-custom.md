# polka-layouts-custom

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-layouts-custom
Status: done

## Scope

P16b of `rd-prod-w2` (§10 P16b; Designer decision: the template lives in `library.json` as `My templates` does
today, the tie is the spread's `templateId`), with `rd-prod-w2-2` P16b (on a single page the own line is the kit's
37 × 28 picture by `page`; `Save as template` there saves `pages: 1`; the name is `Template N`, N over the templates
of that page shape; w2-2 wins where they differ). UI ref "09", "10", the kit's `single-pages` scenario 20 (S22) and
rd-book-1 §2.2–2.5. D8 override: no interface size, no 125/150 % checks. Depends: P16a (`isCustom`), P15b, P15c.

- [x] `src/polka/editor/layouts/useCustom.ts` (new, + test): the spread's own arrangement over `isCustom` (pair and
      single page), `Custom, N frames`; the save step (`addSavedTemplate`, `pages: 1` on a page, the spread's
      `templateId` set to it in one undo step); a same template already saved → nothing added, that tile flashes;
      the name `Template N`.
- [x] `src/polka/editor/layouts/useLayoutsBar.tsx` (+ test): the `Custom` tile first in the row, pressed, two
      layouts that suit beside it; taking a layout from `Custom` shows rd-book-1's toast
      (`Pages 7–8 use Hero + grid. The arrangement you made is gone`, `Undo`).
- [x] `src/polka/editor/layouts/useSheet.ts` (+ test): the sheet's own line (`custom`, no tile pressed) and
      `Save as template` wired to `useCustom` (tab `My templates`, the new name open for typing).
- **Browser check:** `e2e/polka-custom.spec.ts` at 1440 × 900 and 1024 × 768: Z1 (a frame moved 0.6 mm → the
  row's `Custom` tile and the sheet's own line; 0.5 mm → not; page 20 with four frames moved → S22's line), Z2
  (Save: the template in `My templates`, the spread reads its name), Z3 (the same again adds nothing, the tile
  flashes), Z4 (a layout taken from `Custom`: the toast and its `Undo`). Visible Musts are checked by paint (rects /
  `elementsFromPoint`). `e2e/polka-layouts-bar.spec.ts` and `e2e/polka-layouts-sheet.spec.ts` stay green.

## Done

Shipped Z1 (0.6 mm: Custom first and pressed, 85 × 32, the sheet's own line 75 × 28 with the button at the right;
0.5 mm: the layout; page 20 with four frames moved: S22's 37 × 28 line), Z2 (Save: `Template 1` on My templates,
pressed, name open; the spread tied in one step and the bar reads its name), Z3 (the same again adds nothing, the
tile lifts 2 px for 1200 ms, the status line says so), Z4 (`Pages 18–19 use … The arrangement you made is gone`,
Undo brings the frames back). Gaps: the kit's sheet has no flash style (the product animates the tile); the kit's
`book/LayoutThumb.css` (`data-own`: no lift on hover) is not loaded in the product; ⇧[ ⇧] leave Custom without the
toast (`src/editor/**`); Custom alone with Shuffle off needs `SpreadHost`. A trim change scales laid frames off
their layout, so such spreads read Custom (core `setTrim`).
