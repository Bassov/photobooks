# perf-frames-move

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item perf-frames-move
Status: done

Process P-20261219-1705-1 (part 2 of 2): the whole-book and master-tags frame gates still hand-roll their rAF/LoAF loop. Depends: perf-frames-helper (`e2e/perf/frames.ts` `measureFrames`).

## Scope

- [ ] `e2e/polka-whole-book-perf.spec.ts` (B6) and `e2e/polka-master-tags.spec.ts` (T9) run their scroll through `measureFrames`; every spec outside `e2e/perf/` that observes `long-animation-frame` moves too, or the PR body says why it is not a frame gate.
- [ ] Every number and what each line counts stay (`raw`; B6's share keeps reading main-thread work per frame, which `measureFrames` gains as `work`).
- **Done when:** `git grep -l long-animation-frame -- e2e ':!e2e/perf/'` is empty or each hit has a reason; no WORST/MEDIAN/share number changed; `e2e/loaf-gate-canary.spec.ts` still fails on an injected long script through the helper; the specs remove more lines than they add.
- **Hard nos:** no edits to `uikit/**`, `src/**`, `.github/**`, `quality/**`, `eslint.config.js`, `.claude/**`; `e2e/perf/frames.ts` only small additions the moved specs need; no PERF_BUDGETS changes.
- **Browser check:** n/a (test-only); the moved specs and the canary pass locally.
