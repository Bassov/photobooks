## Proposal

Task: e2e-photos-perf-polka — Import, thumbnails and photo tiers on Polka stay fast and sharp (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- Old specs, shared `e2e/fixtures/**`, `PERF_BUDGETS`, playwright config and the live neighbours' files stay as they are.
- Old filmstrip chrome with no Polka counterpart (thumb-size separator, dock gaps): rows say so, no twin.

### Delta / Risk

- New spec files and one own fixture; the tray strip (`.pk-tray-strip`) is the named scrollport, the page never scrolls.
- Small product fix in the tray (`TrayHost` + `stripScroll.ts`): Polka now installs the old editor's idle background warm lane (every gallery thumb stored), and a strip scroll quiets the thumb pipeline as the old filmstrip's scroll does.
- Faults too large here (whole-tray re-render per thumb publish, ensure-all queue leaving tiles in view stuck, first-import long frames) stay as `test.fail` twins and PR `Gaps`.
