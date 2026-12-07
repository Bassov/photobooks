# rd-design-crop

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-crop
Status: done

## Scope

Redesign program stage `rd-design`, item D20 (after D9; rd-book's B8 crop): a photo moved inside its frame in Design,
kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` 4.5 _Crop_ (`37` row 3) and the
Designer spec `rd-design` (4.5 Crop; 5 `photos-in-design` PD10 and the `Crop → PD10` row; 6 D20; 7 D20). Owner
decisions D8 (no interface size), D9, D10.11. Not here: PD01–PD09 (D18, D19), the clipboard (D15), the inspector's
Zoom field and the menu's `Crop` row acting (their files are D17's and D15's).

- [ ] Enter (or a double click) on the one selected photo frame enters crop: the handles leave, the 2 px line stays;
      Esc, Enter or a press elsewhere on the table ends it with the frame still selected
- [ ] In crop a drag (cursor `grab` / `grabbing`) and the arrows (1 % of the frame, Shift 10 %) move the photo inside
      its frame, a wheel over it zooms (100–400 %); the photo never leaves the frame and no paper shows; the frame
      stays where it is; the status line says rd-book's `The photo moves inside its frame. The frame stays where it is`
- [ ] Scenario PD10 `The photo moved in its frame` (`photos-in-design/10-crop.ts`) and the feature `photos-in-design`
      in `pages/rd-design.ts`; the index and pager counts move (Design 7, 39 features)
- **Browser check:** `/uikit/next/#/full/photos-in-design?scenario=The%20photo%20moved%20in%20its%20frame` at
  1440 × 900: the hero in crop with no handles, its photo moved and zoomed; a drag far to the right stops with the
  photo's left edge on the frame's; Esc leaves the hero selected with its eight handles.
- **Done when:** new `e2e/kit-next-design-crop.spec.ts` green at 1440 × 900 for PD10 and the D20 check line (≤ 0.5 px;
  no handles after Enter; the photo's box holds the frame's after any drag, arrow or wheel; "no paper shows" checked
  by paint once; Esc ends with the frame selected); `e2e/kit-next-index.spec.ts`, `e2e/kit-next-pages.spec.ts` and the
  existing `e2e/kit-next-design-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**`
  untouched
