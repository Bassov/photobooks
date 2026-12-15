# stryker-polka-related

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item stryker-polka-related
Status: done

## Scope

Process P-20261215-0341-1: since #1125 every `src/polka` file reaching `src/polka/kit.ts` is NoCoverage in `pnpm stryker:diff` ("Vitest failed to find test files related to mutated files"): the kit imports `react-aria`, declared only in `uikit/package.json`, and the Stryker sandbox does not resolve `uikit/node_modules`.

- [ ] The sandbox resolves the kit's `react-aria` like the worktree (preferred: Vite `resolve.alias`/`dedupe` or a Stryker setting; a root dependency only via `pnpm install --lockfile-only`).
- [ ] `src/polka` stays mutated; no threshold in `quality/gates.json` is lowered.
- [ ] Guard test in `pnpm check:fast`: with the `stryker.diff.config.mjs` vitest settings, `vitest related src/polka/kit.ts` lists ≥1 test file and its graph resolves without `uikit/node_modules`.
- [ ] Re-run stryker on the src/polka files #1125 deferred; kill real survivors in tests or list the rest as one follow-up line in the PR body.
- [ ] No "skip stryker for polka" / in-place rerun workaround left in `docs/agent-loop*.md`.
- **Browser check:** N/A (tooling only).

## Done when

- `pnpm stryker:diff` on this branch, touching `src/polka/kit.ts` and `src/polka/start/BooksScreen.tsx`, reports 0 NoCoverage caused by "failed to find test files related" (the PR's CI `stryker-diff` log shows it).
- Guard test runs in `check:fast`; no polka workaround left in docs.
