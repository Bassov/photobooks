# polka-crop-c1-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-crop-c1-flake
Status: done

## Scope

- [x] `e2e/polka-crop.spec.ts` C1 "pick: the ring, the extent's line and corners, the pale photo with the kit's values, painted (1440 × 900)" (red on #1273 three times, run 49767890931 shard 15/16; the extent corner's middle pixel off SURFACE by 65 while the ring's ink passed): find the cause (product or test) and fix it; the ±2 surface check and the ring ink check stay.
- [x] The other crop paint reads in `e2e/polka-crop.spec.ts` and `e2e/polka-*.spec.ts` reading `.po-crop-*` pixels: fixed the same way or listed with a reason in the PR body.
- **Done when:** `pnpm exec playwright test e2e/polka-crop.spec.ts --repeat-each=20` passes 20/20 locally (count in the PR body); PR body names the cause with evidence.
- **Browser check:** none (e2e only).
- **Hard nos:** no edit to `src/polka/editor/design/panel/**`, `src/polka/cover/**`, `src/polka/editor/layouts/**` and its e2e, `src/shelf/**`, `src/polka/site/**`, masters files, `e2e/polka-master*`, `uikit/**`; no widened tolerance, no removed assertion, no fixed timeout.

## Done note

Cause: not timing. At 160 % the extent's bottom-right corner at 1440 × 900 lies under the spread bar (`.pk-spreadbar`, z 6, floating over the table); `elementsFromPoint` there is `i` < `button.pk-lay` < `.pk-lays` < `.pk-spreadbar` < `.po-crop-corner`. On main that icon is clear at the pixel; with #1273's `src/polka/editor/layouts` checked in, C1 failed 4/4 with the CI value (185, 189, 181: off by 65). Fix: the dot is read with `.pk-spreadbar, .pk-topbar` hidden for that one shot; ±2 and the ring ink check unchanged (with #1273's layouts: 6/6). No other `polka-*` spec reads `.po-crop-*` pixels. polka-crop --repeat-each=20: 360/360.
