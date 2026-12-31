## Proposal

Task: big-folder-1x-input-p95 — Reading 8,333 photos lets a wheel scroll through within one frame (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- No limit, budget, spec or check change; `e2e/polka-big-folder.spec.ts` untouched.
- Kit CSS (tile hover, picture fade, tile shadow) unchanged.

### Delta / Risk

- Cause measured in-test: every drawn tile replayed its 320 ms pop at each read beat (the virtualizer moves drawn rows) and on every scroll back into view; with motion off the wheel waits one frame. A tile now pops once, when its photo is new to the strip.
- Risk: a new photo drawn more than 1 s after it came to the strip shows without its pop.
