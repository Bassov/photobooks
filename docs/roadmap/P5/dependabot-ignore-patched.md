# dependabot-ignore-patched

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item dependabot-ignore-patched
Status: done

## Scope

Goal: the `Dependabot Updates` workflow on main stops failing (runs 46776177235, 46771985032:
`dependency_file_not_resolvable`, `@stryker-mutator/vitest-runner@10.0.0` left in `patchedDependencies`).

- [ ] `.github/dependabot.yml` npm block ignores `@stryker-mutator/vitest-runner` (all update types), with a comment: pinned by pnpm `patchedDependencies`; bump by hand together with re-making the patch.
- [ ] Every other `patchedDependencies` entry (package.json, pnpm-workspace.yaml, uikit/) is ignored the same way; the PR body lists them or says there are none.
- [ ] `.github/dependabot.yml` parses as valid YAML. No change to the patch, package.json or the lockfile.
- **Browser check:** none (CI config only).
