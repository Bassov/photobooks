# main-red-master-grid-inp

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item main-red-master-grid-inp
Status: done

## Scope

- [ ] Perf red on `main` at 40ba8f5: `e2e/polka-master-texts.spec.ts` › frame-budget gates › "editing the grid of a master used by 40 spreads" failed 3 of 3 runs (INP 256 / 224 / 216 ms > 200 ms); green at a243a56. The cause is found by bisecting the two merges (#1402 status fade, #1401 endpaper cell sharp) and named with numbers in the PR body. The product is fixed so the gate passes with margin, without raising a budget, retrying or loosening an assertion. M345 (gesture sentence fade) and M346 (zoomed endpaper cells draw the sharp file) keep their behaviour and tests; the sibling frame-budget gates in the spec stay green.
- **Browser check:** `pnpm test:e2e e2e/polka-master-texts.spec.ts -g "frame-budget gates"` green 3 runs in a row locally, and e2e `polka-cover-photo-paint.spec.ts` M346 green (a zoomed endpaper cell's natural width ≥ its drawn width).
