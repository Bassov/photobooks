# ci-apt-sources

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item ci-apt-sources
Status: done

## Scope

Main CI went red in Playwright browser installs on ubuntu-26.04 (`resolute`) runners: `uikit` run 48554914671 (`apt-get update` only fetched packages.microsoft.com, so every Chromium font package was "Unable to locate") and `integration` run 48525252554 (packages.microsoft.com `resolute InRelease` answered 403 / "no longer signed", so every `apt-get update` exited 100). `scripts/ci-apt-retry.mjs` (#1022) only re-ran `apt-get update` between tries, which cannot recover from either.

- [x] Between tries on GitHub Actions, `scripts/ci-apt-retry.mjs` repairs apt sources: adds the main Ubuntu archive (main restricted universe multiverse, codename from `/etc/os-release`), moves aside the sources.list.d files whose source failed in `apt-get update`, clears apt lists, updates again; ≤3 attempts
- [x] Unit tests cover locate-failure → sources repair → retry and update-failure → failing source disabled → retry; existing cases still pass
- [x] Every caller (`uikit.yml`, `integration.yml`, `perf.yml` install steps) listed in the PR body as covered or left out with a reason
- **Browser check:** none (CI script only)
- **Done when:** the unit tests above pass; the PR's own `uikit`, `integration` and `perf` runs install Chromium green; the PR body names the root cause from the logs
- **Hard nos:** no skipped or loosened checks; browser deps still installed; no edits under `e2e/**`, `uikit/**`, `src/**`
