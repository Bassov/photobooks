## Proposal

Task: screen-pictures-in-ci — scope and Done when: `.cache/agent/task.md`.

### Scope out

- No product change, no new dependency (Playwright `toHaveScreenshot`).
- No kit pictures; the parity specs cover the kit.

### Delta / Risk

- CI Chromium may draw text differently: make the pictures again, never loosen the threshold.
- The spec joins every scoped e2e run.
