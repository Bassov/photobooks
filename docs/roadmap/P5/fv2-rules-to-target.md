# fv2-rules-to-target

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fv2-rules-to-target
Status: done

## Scope

FV2-7: rules reach the 500-line target (523 → ≤500). Follows fv2-rules-third-files (#1374). Not #1297 items 1–4 (lighthouse, stryker-full, e2e-flaky-resolve, codeql/dependency-review).

- [x] Files #1360, #1364 and #1374 did not touch or touched least, biggest first: merge neighbouring rules that say parts of one thing into one line; drop examples, history and rationale; prose paragraphs → one-line rules.
- [x] Cross-file duplicates: a rule stated in two files stays only in its source of truth.
- [x] Instructions a tool already enforces go (evidence: script path and its message).
- [x] `quality/budgets.json` `rules.maxLines` lowered to the measured total; `quality/rules-inventory.json` unchanged (no override row went stale, `--check` passes).
- **Done when:** `node scripts/inventory-rules.mjs --check` passes with a total ≤500 (`rules.target`) and `rules.maxLines` = the measured total; the PR body has before/after per file, a removed/merged/shortened table and a no-weakening statement.
- **Browser check:** N/A (agent docs only).
- Lane: text only plus the inventory/budget files; no `.github/workflows/**`, `scripts/**`, `eslint.config.js`, `quality/gates.json`, `e2e/**`, `src/**`, `uikit/**`, `openspec/specs/**`.
