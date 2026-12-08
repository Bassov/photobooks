# rd-book-r64-dash-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-r64-dash-flake
Status: done

## Scope

- [x] `e2e/kit-next-book-r64-dash.spec.ts` M202 remove dialog sentence: measure its width once the alert dialog's open animation (`pk-dlg-rise`, 420 ms, scale 0.985 → 1) has ended, not mid-rise (CI read 334.64 vs 335.38 on #961 and #966); no tolerance change, no retry.
- [x] Cause shown with a per-frame probe of the sentence width against the animation's `currentTime`; the spec passes `--repeat-each=10` locally.
- [x] Every other kit-next spec that measures inside a freshly opened dialog is listed in the PR body as fixed or left out with a reason.
- **Browser check:** none (test-only change; the kit is unchanged).
