# e2e-motion-default

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item e2e-motion-default
Status: done

Process item P-20261217-0348-1: Playwright emulates `prefers-reduced-motion: reduce` for every spec (the kit already collapses every duration under it), so a spec never reads geometry or paint mid-animation; specs whose subject is motion opt back in.

## Scope

- [x] `playwright.config.ts` `use.reducedMotion: 'reduce'`; the perf lane (`E2E_LANE=perf`) keeps `no-preference` so frame budgets measure the motion users see.
- [x] Drop the now-redundant per-spec `reducedMotion: 'reduce'` lines (file-level `test.use`, `beforeEach` / helper `emulateMedia`); every assertion kept. In-test toggles of a reduced-motion test stay. Off limits: `e2e/site-*.spec.ts`, `e2e/static-export-viewer.spec.ts`, `e2e/fixtures/shelfPerf.ts`, `e2e/polka-design-copy-draw.spec.ts`, `e2e/polka-design-cover.spec.ts`, all `src/**` / `uikit/**`.
- [x] Specs whose subject is motion get `test.use({ reducedMotion: 'no-preference' })` on that describe.
- [x] `e2e/polka-preview.spec.ts` `with motion` M1: from the bar's Preview, open the book, flip by key and by click (the page changes, by DOM and by paint), leave through the fade; fails with PreviewOpen's key handler stubbed.
- [x] `docs/agent-loop.md`: one line: motion is off in e2e by default; motion specs opt in and wait with `animationsSettled`.
- **Done when:** CI integration green, 0 new quarantines; `git grep -c "reducedMotion: 'reduce'" e2e` drops by ≥30; burn-in 10× of `polka-finish-site.spec.ts` and `polka-cover-designs.spec.ts` 0 unexpected; the Preview flip spec fails with the flip handler stubbed (PR body).
- **Expect:** first_pass_rate 0.63 → ≥0.70 within 30 runs; resume_rate 0.18 → ≤0.15; check_share 0.45 → ≤0.42; hours_to_merge_p50 ≤1.30.
- **Browser check:** none (test infrastructure only; no product code).

## Done

`reducedMotion: 'reduce'` in e2e 54 → 17. Motion-subject tests found by two local sweeps (34 + 108 spec files, 1337 tests) under the new default: 55 describes/tests opt back in; the site-* specs (off limits) pass under it as they are. Burn-in 10×: 320/320. M1 fails with the key flip stubbed (`Expected: "1"`, `Received: "0"`).
