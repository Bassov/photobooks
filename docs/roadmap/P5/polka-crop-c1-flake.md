# polka-crop-c1-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-crop-c1-flake
Status: done

## Scope

- [ ] `e2e/polka-crop.spec.ts` C1 "pick: the ring, the extent's line and corners, the pale photo with the kit's values, painted (1440 × 900)" (red on #1273 three times, run 49767890931 shard 15/16; the extent corner's middle pixel off SURFACE by 65 while the ring's ink passed): find the cause (product or test) and fix it; the ±2 surface check and the ring ink check stay.
- [ ] The other crop paint reads in `e2e/polka-crop.spec.ts` and `e2e/polka-*.spec.ts` reading `.po-crop-*` pixels: fixed the same way or listed with a reason in the PR body.
- **Done when:** `pnpm exec playwright test e2e/polka-crop.spec.ts --repeat-each=20` passes 20/20 locally (count in the PR body); PR body names the cause with evidence.
- **Browser check:** none (e2e only).
- **Hard nos:** no edit to `src/polka/editor/design/panel/**`, `src/polka/cover/**`, `src/polka/editor/layouts/**` and its e2e, `src/shelf/**`, `src/polka/site/**`, masters files, `e2e/polka-master*`, `uikit/**`; no widened tolerance, no removed assertion, no fixed timeout.
