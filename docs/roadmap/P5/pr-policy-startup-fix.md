# pr-policy-startup-fix

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item pr-policy-startup-fix
Status: done

## Scope

- [ ] Find why the `pr-policy` workflow ends in `startup_failure` on every PR since 2026-12-05 (read the run's startup annotation) and fix it in `.github/workflows/pr-policy.yml`, so the gate ratchet (test-file-deleted, item-criteria-loosened, waivers) runs on every PR again.
- [ ] Drop the stale "Rig PR #12 head …; swap to the release tag once tagged" comment (the pin is already a tag).
- [ ] PR body names the root cause with the run id and annotation text, and how the fix was verified.
- **Browser check:** none (CI workflow only).

## Done when

- This PR shows a `pr-policy` check run that concludes success (or a real ratchet failure), not `startup_failure`.
- After the merge, `gh run list -w pr-policy -L 10` has 0 `startup_failure` on new PR runs.
