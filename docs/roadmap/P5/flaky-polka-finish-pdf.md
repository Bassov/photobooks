# flaky-polka-finish-pdf

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item flaky-polka-finish-pdf
Status: done

## Scope

- [x] Name why `e2e/polka-finish-pdf.spec.ts` fails at random (main run 50126415583 shard 11, P10 line 609 `bar` not found; P6 and P3 red outside the diff on #1321, #1323), with evidence from the CI trace and a repro.
- [x] Fix the test's synchronisation or the product; no retry, longer timeout, skip or looser assertion; `quality/gates.json` untouched.
- **Done when:** cause named with evidence in the PR body; 15 consecutive green runs of the whole spec under CI-like conditions (coverage build, 1 worker), 0 failures.
- **Browser check:** none (e2e test synchronisation only).
- **Hard nos:** no edit to `quality/gates.json`, `uikit/**`, `src/shelf/**`, the Design panel or frame menu.

## Done

- Cause: the card's check runs when the sheet opens (and again for another booklet); while it runs the card shows one `checking` row, then its rows come in at once and move Options and `Save PDF` down ~105 px. The spec clicked in the card without waiting for the check, so a press that went down while the rows landed missed (CI trace: "Checking the book…" in the frame at the click, click at y 499, the button then at y ≈ 604; the card stayed at rest). A scratch repro that ends a held check at `pointerdown` loses the `Save PDF` press 3/3 (button 374 → 482 px).
- Fix: `openSheet` and a new `pickBooklet` wait until the `checking` row is gone (P1, P2, P3, P7 use it). Test file only; 15 × the whole spec (150 tests, `E2E_COVERAGE=1`, 1 worker): 150/150 green.
