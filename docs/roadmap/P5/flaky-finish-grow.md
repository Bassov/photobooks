# flaky-finish-grow

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item flaky-finish-grow
Status: done

## Scope

- [x] `e2e/kit-next-finish-grow.spec.ts` «with motion › the height moves in 240 ms…» (red on main 1152a21, integration run 50469031496, e2e 15/16: the move ended 238.55 ms after the press) measures the move from the height transition's own start (`CSSTransition.startTime`, same origin as `performance.now()`), so `end − start > 240` holds by construction; no retry, timeout, skip or wider bound.
- [x] A test that presses after a vsync whose frame has not run yet (the CI case, built by a busy main thread) pins that the transition then starts before the press and still takes its 240 ms.
- **Done when:** cause named in the PR body with the numbers; `pnpm playwright test e2e/kit-next-finish-grow.spec.ts --repeat-each=30 --retries=0` 30/30, and the same with `--workers=4` beside other Finish specs; the spec is not in `quality/gates.json` `e2e.flakySpecs`.
- **Browser check:** none (e2e synchronisation only; `useGrow` already ends the move on `transitionend`).
- **Hard nos:** no edit to `src/polka/plan/**`, `src/polka/cover/SheetImage.tsx`, `uikit/src/ui/Picture/**`, `quality/gates.json`, `uikit/scripts/qa.mjs`.

## Done

- Cause: a CSS transition's start time is its frame's time (the vsync the frame began at), not the moment the style changed. A press that lands after a vsync whose frame has not run yet starts the move before the press (repro: 17–28 ms before; the old `end.t > 240` then fails 8/8 with 224–236 ms). From an idle page the opposite: the first frame comes 30–95 ms after the press, which pushed the old press-relative upper bound (`< 360`) to 351–365 ms under 4 workers. Both bounds now run from the transition's start (`240 < end − start < 360`); the product (`useGrow` clears `data-moving` on `transitionend`) is unchanged.
