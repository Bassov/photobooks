# perf-frames-helper

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item perf-frames-helper
Status: done

Process P-20261219-1705-1 (part 1 of 2): the new-tree frame gates hand-roll their own rAF/LoAF loop, keep no frame array and do not say where a slow frame's time went. Part 2 (`perf-frames-move`) moves `e2e/polka-whole-book-perf.spec.ts` and `e2e/polka-master-tags.spec.ts` (T9).

## Scope

- [x] `e2e/perf/frames.ts`: `measureFrames(page, run, { count: 'raw' | 'ours' })` returns per-frame duration plus main-thread / scripts / style+layout / render ms (from LoAF), and median, worst and long-frame share; attaches `perf-frames.json` (the full array) through `testInfo.attach`; a failing expect message lists the 3 slowest frames with their split. Reuses `e2e/perf/perfFixture.ts` (LoAF observer, attach).
- [x] `e2e/kit-shelf-frames.spec.ts` (P1/P2) and `e2e/polka-site-shelf.spec.ts` (S4) move onto the helper; every number and what each line counts stays (kit-shelf P1/P2 and S4 (c) count `ours`, the rest `raw`).
- [x] `pnpm perf:ci-like <spec>`: runs one spec pinned (taskset) to the CI perf lane's core count with the same Chromium flags, 3 repeats.
- [x] `docs/agent-loop.md` reference line: on a perf red, read `perf-frames.json` from the run's artifacts or run `pnpm perf:ci-like`.
- **Browser check:** none (e2e infrastructure only; no UI change).

## Done when

- The two specs import `e2e/perf/frames.ts`; neither observes `long-animation-frame` itself.
- No WORST/MEDIAN/share number changes, no `ours`/`raw` switch.
- An injected long script still fails a gate through the helper.
- The PR's CI run of the two specs has `perf-frames.json` in its artifacts, or the PR body says which artifacts the workflow uploads (no `.github/**` edits).
- The moved specs remove more lines than they add (helper excluded).
- `pnpm perf:ci-like e2e/kit-shelf-frames.spec.ts` runs locally; its summary is in the PR body.

## Hard nos

- No edits to `uikit/**`, `src/**`, `.github/**`, `quality/**`, `eslint.config.js`, `.claude/**`, `e2e/polka-whole-book-perf.spec.ts`, `e2e/polka-master-tags.spec.ts`; no PERF_BUDGETS changes.
