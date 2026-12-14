# gl-faces-longtask

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item gl-faces-longtask
Status: done

## Scope

`e2e/gl-faces-probe.spec.ts` `6 pages at 2× paint without a long task over 50 ms` (`run.longest ≤ 50`) failed on CI on two unrelated PRs (#1137 run 49249567874, #1138 run 49249579856, e2e 11/16); neither touches `src/site/book/gl/**`. Owner perf rule: no stalls on the main thread, slice heavy work, no budget raised by the agent.

- [x] Reproduce: the spec ≥20 times locally, quiet and under CPU load; `run.longest` per run recorded
- [x] Attribute each long task in the probe (`window.__glFaces.run`) to a face slice of `src/site/book/gl/**` (the line that yielded) and to LoAF scripts; the failure message carries the attribution
- [x] Ours: slice it (grain bands, paint bands, canvas backing allocation in its own task) with unit checks of the slicing; not ours: evidence in the PR body as a proposed gate change for the Owner, assert kept as is
- [x] Every caller of the sliced path (site reader, open book endpaper) listed in the PR body as fixed or left out with why
- **Browser check:** none (no UI change); the probe spec is the check
- **Done when:** 20/20 local runs ≤ 50 ms (max stated); PR body has before/after `longest` numbers and the attribution
- **Hard nos:** no budget change (`longest ≤ 50` stays); no edits outside `src/site/book/gl/**`, `e2e/gl-faces-probe.spec.ts` (off limits: `src/editor/**`, `src/polka/**`, `uikit/**`, `vite.config.ts`, `knip.json`, `.dependency-cruiser.cjs`, `src/core/**`)
- **UI kit:** none

## Done

Quiet: 20/20 runs `longest` 0 ms before and after. Under 8-worker contention the faces' own slices held 50–75 ms (grain band at 2^18, canvas backing allocation + paint band 0); those are sliced finer now. The rest of the loaded failures were script-less tasks and the editor booting on `/` inside the measured window (not GL code): proposed to the Owner in the PR, assert unchanged.
