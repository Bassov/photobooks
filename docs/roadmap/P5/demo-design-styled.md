# demo-design-styled

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-design-styled
Status: done

## Scope

Owner 2026-12-10, top priority (the talk of 11 Dec 2026): in the new kit's `#/demo`, a frame with a style (White
mat, Hairline, Soft corners, own numbers) shows that style on Design's own surface, not only in Arrange, the whole
book and Preview (Studio review `demo-owner-2026-12-10`, code-read §Other 15). Kit only, new tree `uikit/next/`.
`design/DesignSurface/DesignSurface.tsx` draws its photo and empty frames with rd-book's `Slot` and no `look`.
Not here: `design/demo/DesignDemo.tsx` (another lane holds it) passing its `styles` to the surface.

- [ ] `DesignSurface` takes each frame's style (`styles`) and draws a photo or empty frame with its look, as the
      book's paper takes it (`madeSpreadOf`: any style but None, or None with numbers typed by hand)
- **Browser check:** `/uikit/next/#/demo?scenario=Spread&still=1`, `Design`, the hero, Style › White mat: a white
  mat inside its edge on the surface; Hairline: the mat goes, a dark line on its edge; `Arrange`: the hero in Hairline.
- **Done when:** new `e2e/kit-next-demo-fix-design-styled.spec.ts` in `#/demo` at 1440×900: the styled hero's paint
  on Design's surface (clipped-screenshot pixels: the mat's white band, the line's ink) against the plain `s1`,
  changed in Design at once, and Arrange's hero still in Hairline. Green once `DesignDemo` passes `styles={styles}`.
