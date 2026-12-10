# ci-install-deps-retry

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item ci-install-deps-retry
Status: done

CI e2e shards fail at "Install Playwright system deps" on runner apt hiccups (`playwright install-deps chromium`
exit 100; runs 48430131987, 48444432411, 48453072287). Every such step already runs through
`scripts/ci-apt-retry.mjs` (ci-apt-retry, #665), but its retries reuse the same apt index, so a stale index fails
all three tries.

## Scope

- [ ] `scripts/ci-apt-retry.mjs`: up to 3 tries; between tries (GitHub Actions with apt only) `sudo apt-get update`
      (best effort) and a fixed 15 s wait; fail with the last exit code after the third try.
- [ ] Every install-deps / `--with-deps` call under `.github/` goes through the script: `integration.yml` and
      `perf.yml` already do; `uikit.yml` "Install Chromium for uikit qa" gets wrapped. Conditions, cache keys and
      step order unchanged.
- [ ] Unit: `scripts/ci-apt-retry.test.mjs` pins the update-between-tries order, the fixed delay and the
      failed-update path.
- **Browser check:** none (CI only).
