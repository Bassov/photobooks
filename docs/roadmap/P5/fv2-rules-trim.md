# fv2-rules-trim

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fv2-rules-trim
Status: done

FV2-7: first deletion of `delete`-class agent rules (PR #1297 "Proposed follow-up deletion items" item 6). Owner-approved process item.

## Scope

- [x] Delete the `AGENTS.md` commands table (package.json and `docs/agent-loop.md` already say it).
- [x] Delete the planning reviewer's copies of `openspec/config.yaml` rules (the brief passes them).
- [x] Delete the agent-loop pointer table and its "How:" lines if they live outside `docs/agent-loop.md`; if they live there, leave them (off limits while #1320 is open) and list them as a follow-up in the PR body.
- [x] Delete the generic anti-slop list in skill `ui-review`.
- [x] Delete `data-model.md`'s schemaVersion number.
- [x] Where a deleted line is the only home of a fact, keep one pointer to the real source, not a copy.
- [x] Lower `quality/budgets.json` `rules.maxLines` to the new total.
- **Browser check:** none (docs / agent rules only).

## Done when

- `node scripts/inventory-rules.mjs --check` passes and its total is lower; the PR body shows the before/after total and lines per source.
- `rules.maxLines` equals the new total.
- grep shows no remaining reference to a deleted table / anchor.

## Hard nos

- Not items 1–4 of #1297 (lighthouse, stryker, codeql are not decided).
- Off limits: `docs/agent-loop.md`, `.github/workflows/**`, `playwright.config.ts`, `e2e/**`, `src/**`, `uikit/**`.

## Done

Rules total 930 → 891 lines, `rules.maxLines` 929 → 891. Deleted 32 `delete`-class rows (AGENTS.md commands table, planning-reviewer copies of `rules.*`, ui-review anti-slop + product-UI duplicates) and the data-model schemaVersion number; one pointer each. The agent-loop pointer table and "How:" lines live in `docs/agent-loop.md` and stay there (off limits while #1320 is open): follow-up after #1320 merges.
