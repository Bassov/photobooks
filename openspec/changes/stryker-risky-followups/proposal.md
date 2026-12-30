## Proposal

Task: stryker-risky-followups — A local mutation run covers the same files as CI and the report says why a file was skipped (scope / Done when: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- No change to `scripts/stryker-scope.mjs`, `stryker.config.mjs`, thresholds or the rig dependency version (separate relaunch moves the pin back to a tag).
- No product source (`src/`, `uikit/`, `e2e/`).

### Delta / Risk

- The rig's `report-section-pack` runs its own `ci-report-comment.mjs` (Node built-ins only), so the new `reason` input works while the host still installs rig v0.2.30.
- Security: the free-text reason reaches the composite script through `env`, never `${{ }}` inside `run:`.
