# e2e-related-kit

Tag: process
Milestone: P5
Title: Bug: /next-roadmap-item e2e-related-kit
Status: done

## Scope

Retro P-20261117-0221-1. The local related-e2e step also reads test ids from `uikit/src` diffs. #636 (cover-pdf-kit, `print-dialog.spec.ts:191` broke on the kit `print-imposition` / `print-done-cover` ids in `uikit/src/demo-parts/dialogs.tsx`) and #634 (site-reader-e2e-flake, `kit-preview-fold-strip.spec.ts:85` broke after a kit ReaderGl change) were caught only by CI. Both local runs printed "0 changed test id(s)". Root cause: `scripts/e2e-related.mjs` `SRC_FILE` matched only `^src/`, and its git diff / ls-files calls passed only `-- src`.

- [x] `SRC_FILE` also matches `^uikit/src/.*\.(ts|tsx|css)$`
- [x] The three `-- src` pathspecs become `-- src uikit/src`
- [x] A unit test replays a `uikit/src` hunk that adds `data-testid="print-done-cover"` and checks that `e2e/print-dialog.spec.ts` is selected
- [x] The cap (`E2E_RELATED_MAX`, 12) and the flaky/changed skip stay unchanged
- **Browser check:** none (script only)
- **Done when:** `node scripts/e2e-related.mjs --list --range <#636 base>..<#636 head before RESUME>` selects `e2e/print-dialog.spec.ts` (output in the PR body); the #634 first-head replay is in the PR body, and the PR says whether it selects `kit-preview-fold-strip.spec.ts` (if not, which id is missing); the script's unit tests pass and `pnpm check:fast` is green
- **Hard nos:** only `scripts/e2e-related.mjs` and `scripts/e2e-related.test.mjs`; no edits under `uikit/`; the matcher reads test ids only; no new CI job, gate or rule text
