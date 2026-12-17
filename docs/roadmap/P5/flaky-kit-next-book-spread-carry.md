# flaky-kit-next-book-spread-carry

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item flaky-kit-next-book-spread-carry
Status: done

## Scope

- [x] Name why `e2e/kit-next-book-spread-carry.spec.ts` WB01 fails at random (main run 50149869754 shard 14, line 380 `hand y = 83.8897, want 86`; red outside the diff on #1308, #1316, #1321, #1322, #1325), with evidence from a repro.
- [x] Fix the kit code or the test's synchronisation; no retry, longer timeout, skip or looser tolerance; `quality/gates.json` untouched.
- **Done when:** cause named with evidence in the PR body; 6 consecutive green runs of the whole spec under CI-like conditions, 0 failures.
- **Browser check:** none (the hand's grip in the kit demo, pinned by WB01).
- **Hard nos:** no edit to `quality/gates.json`, `uikit/next/src/shelf/**`, `src/shelf/**`, `src/polka/**`.

## Done

- Cause: the pointer on the label row hovers the cell, and its paper lifts 4 px (`translateY(-4px)`, a 240 ms `--t-move` transition). `useSpreadCarry.press` took the grip from the paper's transformed rect, read when the press landed, so the hand was put 0–4 px above the paper's rest place, however far the lift had got by then. WB01 pressed right after the move: unmodified code fails 7/20 (`--repeat-each=20`, 3 workers) at `hand y` 84.88 / 83.89 / 83.21. Those are a few repeated values, one per frame of the eased lift. A press after the lift has settled is 82 every time (3/3).
- Fix: the grip comes from the paper's `.pk-fp-half` (its untransformed box): once the carry starts the book's papers drop the lift (`[data-carrying]`), and the hand starts from the place its source keeps. WB01 now presses after the lift has settled and checks the paper is at `-4` first, so the old code fails every run. Whole spec × 6 (48 tests, 1 worker): 48/48 green on the plain build and 48/48 on the coverage build (`E2E_COVERAGE=1`).
