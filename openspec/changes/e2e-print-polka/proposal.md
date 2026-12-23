## Proposal

Task: e2e-print-polka — Print and PDF specs on Polka (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- The old specs stay (they go with `polka-only`); no old spec, shared `e2e/fixtures/**`, `quality/**` or product code is edited.
- Old-look assertions (the Print pill, the print dialog's and Print presets' geometry and paint, `design-r30-print-checkbox`) are dropped: Polka draws other parts, which its kit-parity specs pin.

### Delta / Risk

- New perf gates in the perf lane use the existing `PERF_BUDGETS` (no budget entry). The PDF gate is released from a page task, so the app's handler cost counts in the LoAF window.
