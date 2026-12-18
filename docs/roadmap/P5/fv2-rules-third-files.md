# fv2-rules-third-files

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fv2-rules-third-files
Status: done

## Scope

FV2-7 third pass (after #1360, #1364): the remaining big rule files say each thing once, in one line. Not #1297 items 1–4.

- [x] Files #1360 and #1364 did not touch, or touched least, biggest first (`node scripts/inventory-rules.mjs`): merge neighbouring rules that say parts of one thing; drop examples, history and rationale; prose → one-line rules.
- [x] Cross-file duplicates: a rule stays only in its source of truth (the other gets a pointer or nothing).
- [x] Rules that only restate what a gate, hook or script checks and reports go (evidence: script path + message).
- [x] `quality/rules-inventory.json` rows/overrides updated; `quality/budgets.json` `rules.maxLines` lowered to the measured total.
- **Done when:** `node scripts/inventory-rules.mjs --check` passes and the total is ≥50 lines below main's at start (576 → ≤526); PR body has before/after per file, a removed/merged/shortened → why table, and a no-weakening statement.
- **Browser check:** N/A (agent docs only).
- **Lane:** text only plus inventory/budget files; no `.github/workflows/**`, `scripts/**`, `quality/gates.json`, `e2e/**`, `src/**`, `uikit/**`, `openspec/specs/**`; no gate behaviour change.
