# demo-draw-id

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-draw-id
Status: done

## Scope

- [x] Owner 2026-12-10 (demo review, README row 5, kit only, `uikit/next/`): a frame drawn with Design's Frame tool
      in `#/demo` removes another frame on 11 of 13 spreads. `design/demo/DesignDemo.tsx` named drawn frames
      `frame-N` from a counter that restarts with each mount, colliding with the walk's `frame-1` … ids
      (`demo/book.ts` `frameIds`), and `add` drops the frame of the same id. A frame (or text frame) Design makes
      takes an id past the highest `frame-N` (`text-N`) of the spread's frames, so it joins them as the next slot
      (rd-demo-1 4.7, `madeSpreadOf`), also after a remount and an Undo.
- **Browser check:** new `e2e/kit-next-demo-fix-draw-id.spec.ts` at 1440×900: in `#/demo` Design, on each of the
  walk's 13 spreads draw a frame, then a second: the frame count grows by one each time, every earlier frame id and
  painted photo stays; Undo takes only the second. After leaving a spread and coming back, a new drawn frame keeps
  the frames there.
