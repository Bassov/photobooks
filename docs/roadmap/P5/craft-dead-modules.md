# craft-dead-modules

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item craft-dead-modules
Status: done

## Scope

Craft review step 1 (comment 9): modules that only their own tests import survive the knip gate, because default knip counts test files as entries. `knip --production` did not catch them either: `project` had no `!` patterns, so production mode saw no project files at all.

- [x] Delete the production-dead modules and their own tests: the 4 named by comment 9 (`homeActionDisabled.ts`, `clickIfPresent.ts`, `editorHasContent.ts`, `promptBookTitle.ts`) plus the ones production mode finds (`BookTitleChrome.tsx`, `photo/metadataPool.ts`, the test-only barrels `publish/index.ts` and `site/export/index.ts`; their tests import the modules directly)
- [x] `knip.json`: `src/**` is production project; test helpers (`*.test-helpers.ts`, `testing/`) and the dev-only lab page (`src/derivatives/lab`) are kept out, each with a reason
- [x] `pnpm knip` runs `knip && knip --production --include files` (the existing `knip` gate in `quality/gates.json` calls it)
- **Browser check:** none (no behaviour change; deleted modules had no production importer)
- **Done when:** `knip --production --include files` reports 0 unused files (before: 39 once `src` is production project; counts in the PR body); the gate fails on a planted test-only module (output in the PR body); `pnpm typecheck`, unit tests, `pnpm test:e2e:changed:quiet` green
- **Hard nos:** no edits under `uikit/**`, `scripts/**`, `e2e/**`, `quality/**`, `src/editor/publish/**`, `src/render/**`, `src/project/session/**`; no dependency changes; no behaviour change
