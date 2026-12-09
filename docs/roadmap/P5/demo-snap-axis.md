# demo-snap-axis

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-snap-axis
Status: done

## Scope

Bug (Owner demo review 2026-12-10, README row 1): in the new kit's `#/demo` Design a frame moved sideways catches the columns, margins and frames' edges, but moved up or down it catches only a lying guide (pages 7–8 alone). `uikit/next/src/design/demo/snap.ts` `snapTargetsY` returned the lying guides only; rd-design spec 4.5 names `guide`, `margin`, `column` / `row`, `frame edge` (`row n` from the top).

- [x] `snapTargetsY` takes the spread, the frames and the moving ids like `snapTargets`: the top and bottom margins and each row's top and bottom (`row n`, with Grid on), the other frames' top and bottom edges, the lying guides (Guides on); nothing with Snap off. `useDrag` (move, size), `useDraw` and `caughtAt` pass them
- [x] Unit test `uikit/next/src/design/demo/snap.test.ts`: a move up/down within reach of the top margin, a row and another frame's edge lands on it; out of reach, Snap off, the moved frame itself and sideways catches unchanged
- [x] e2e `e2e/kit-next-demo-fix-snap-axis.spec.ts` in `#/demo` Design: the Title held, moved down and back up to 2 px under the top margin lands exactly on it with a lying snap line; red on the unfixed code (2 px off)
- **Browser check:** `#/demo` Design, drag a frame up or down near the top margin, a row line or another frame's edge: it jumps onto the line and a lying snap line with its label shows
- **Done when:** the unit cases and the e2e pass; the e2e fails on the unfixed code
- **Hard nos:** only `design/demo/snap.ts`, `useDrag.ts`, `useDraw.ts` (call site), the new unit test and e2e, and the gestures of existing e2e that now land within 6 px of a row, margin or frame edge (`kit-next-design-move-size`, `-snap-more`, `-type-lines`: moved clear, intent kept); no other demo-fix lane's files
