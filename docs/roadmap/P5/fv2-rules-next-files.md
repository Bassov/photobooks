# fv2-rules-next-files

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fv2-rules-next-files
Status: done

## Scope

- [ ] FV2-7 next pass: the rule files fv2-rules-big-files (#1360) did not touch, biggest first (`node scripts/inventory-rules.mjs`): merge neighbouring rules that say parts of one thing into one line, drop examples / history / rationale, prose → one-line rules; cross-file duplicates stay only in their source of truth; rules a tool already enforces go (evidence: script + message). Update `quality/rules-inventory.json` and lower `quality/budgets.json` `rules.maxLines` to the measured total. Not #1297 items 1–4.
- **Done when:** `node scripts/inventory-rules.mjs --check` passes and the total drops by ≥50 (655 → ≤605); PR body has before/after per file, a removed/merged/shortened → why table and a no-weakening statement.
- **Browser check:** N/A (agent docs only).
