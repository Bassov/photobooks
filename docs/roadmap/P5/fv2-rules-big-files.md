# fv2-rules-big-files

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fv2-rules-big-files
Status: done

## Scope

Source: factory-v2 FV2-7 (rules ≤500 lines) and PR #1297 (rules inventory). Follows fv2-rules-trim (#1323), fv2-rules-script (#1327), fv2-rules-md-rows (#1331), fv2-rules-dupes (#1352) and fv2-rules-stale (#1355). Kind cfix. Not #1297 items 1–4 (lighthouse, stryker-full, e2e-flaky-resolve, codeql/dependency-review).

- [x] Biggest files first: `docs/agent-loop.md`, `docs/roadmap/RULES.md`, `.claude/skills/write-tests/SKILL.md`, `openspec/config.yaml`, then the next biggest by `node scripts/inventory-rules.mjs`; merge neighbouring rules that say parts of one thing into one line, drop examples, history and rationale, turn prose paragraphs into one-line rules.
- [x] Instructions a tool already enforces go (evidence: the script path and the message it prints).
- [x] Update `quality/rules-inventory.json` (rows, overrides) and lower `quality/budgets.json` `rules.maxLines` to the new measured total.
- **Done when:** `node scripts/inventory-rules.mjs --check` passes and the total drops by ≥50 lines (712 → ≤662); the PR body has before/after totals per file, a table `removed/merged/shortened line → why`, and a statement that no rule still in force was weakened.
- **Lane:** text plus the inventory/budget files only; no `.github/workflows/**`, `scripts/**` code, `quality/gates.json`, `e2e/**`, `src/**`, `uikit/**`, `openspec/specs/**`. No gate behaviour change.
- **Browser check:** none (agent docs only, no UI).
- **UI kit:** none (no matching component)
