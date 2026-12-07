# rd-design-fill-layouts

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-fill-layouts
Status: done

## Scope

Redesign program stage `rd-design`, item D19 (after D18, rd-book's B10 layout keys, rd-foundation's F6 `Toast`):
`Fill empty frames` and the layouts by key in Design, kit only, new tree `uikit/next/` only. Design: the Studio
hand-off `rd-design` 4.8 _Photos in Design_ (`39`) and the Designer spec `rd-design` (4.8; 5 `photos-in-design`
PD06–PD09; 6 D19; 7 D19). Owner decisions D8 (no interface size), D9, D10.11. Not here: crop (D20), the cover and
the narrow window (D21).

- [ ] `Fill empty frames` in Design puts the unplaced photos into the book's empty frames, in page order and the
      tray's order, as one step of Undo, and says so in a toast with `Undo`: `1 photo placed in the empty frame on
page 8`; `4 photos placed in empty frames`; with frames left over `4 photos placed. 2 frames are still empty`
- [ ] Off when the book has no empty frame or no unplaced photo, with its tooltip: `No empty frames in the book`,
      `Every photo is placed`
- [ ] `Shift [` / `Shift ]` in Design step through the layouts that suit pages 7–8 (the frames move in 240 ms) and
      the status line names the one that came for 2.5 s: `Layout 2 of 5, Hero + grid` (the name 600 ink); with one
      fitting layout nothing changes and the line says `Only one layout fits these photos`
- [ ] Scenarios PD06–PD09 on the `photos-in-design` page; the index and pager counts stay
- **Browser check:** `/uikit/next/#/full/photos-in-design?scenario=Photos%20shown` at 1440 × 900: `Fill empty
frames` fills page 8's empty frame and the toast says so, `Undo` empties it again; the button is then off with
  `No empty frames in the book`; `Shift [` and `Shift ]` change the layout of pages 7–8 and name it.
- **Done when:** new `e2e/kit-next-design-fill-layouts.spec.ts` green at 1440 × 900 for PD06–PD09 and the D19 check
  line (≤ 0.5 px; a toast's appearance checked by paint once); `e2e/kit-next-index.spec.ts`,
  `e2e/kit-next-pages.spec.ts`, the existing `e2e/kit-next-design-*.spec.ts` and the frame specs that cover `Tray` /
  `PhotoTile` / `Toast` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
