# rd-demo-gather

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-gather
Status: done

## Scope

Redesign program stage `rd-demo`, item X12 (after X9 `rd-demo-finish`): the gathering before Finish on `#/demo` of
the new kit, kit only, new tree `uikit/next/` only. Design: Designer spec `rd-demo` 4.6, 6 X12, 7 X12; Studio
hand-off `rd-demo` 4.6 (`editor/ui.js` 296–345). Owner decisions D8 (no interface size), D9, D10.11. Not here:
Settings (X10), the site (X11), Design and Masters (X8), the cross-fade between screens.

- [x] `demo/Gather.tsx` + `Gather.css`: on the bar's `Finish` on the whole book in Arrange (window ≥ 760, no reduced
      motion, no `still=1`), up to 24 papers in view fly as ghosts to the window's middle (560 ms, `SOFT`, step
      `min(34, 420 / n)`, opacity 0 from 0.82), the papers under them hidden; a `Book3D` open flat fades in 200 ms
      before the last lands, 360 ms later the ghosts go, the sheet rises and the book closes into `BookSide`'s box,
      ending flat from the front (`front` pose); on `settled()` `BookSide`'s own cover takes its place
- [x] Esc or a press during it: straight to the open sheet, nothing of the gathering left; from a spread, the cover,
      a master: the sheet's rise alone; outside the demo Finish's demo behaves as today
- **Browser check:** `/uikit/next/#/demo?scenario=Whole%20book` press the bar's `Finish`: the spreads fly together
  into an open book, which closes into the sheet's book; press `Finish` again from pages 7–8: the rise alone.
- **Done when:** new `e2e/kit-next-demo-gather.spec.ts` green with a paused clock: ghosts ≤ 24, their step
  `min(34, 420 / n)`, the sheet's book box at the end equals the box Finish shows without the gathering; Esc mid-way →
  open sheet, no ghosts; reduced motion, `still=1`, a window under 760 and a spread → no ghosts, the rise alone; one
  paint check (`elementsFromPoint`) that the papers under the ghosts are hidden mid-flight and `BookSide`'s cover
  shows at the end; no console error. `e2e/kit-next-finish-*`, `e2e/kit-next-shelf-*`, `e2e/kit-next-demo-*` stay
  green.
