# fv2-rules-stale

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fv2-rules-stale
Status: done

## Scope

Source: factory-v2 FV2-7 (rules ≤500 lines) and PR #1297 (rules inventory, `judgement` rows). Follows fv2-rules-trim (#1323), fv2-rules-script (#1327), fv2-rules-md-rows (#1331), fv2-rules-dupes (#1352). Kind cfix. Not #1297 items 1–4 (lighthouse, stryker-full, e2e-flaky-resolve, codeql/dependency-review).

- [ ] Stale rows: with `quality/rules-inventory.json` and the rule files it lists, delete rules that point at files, scripts, commands, gates, checks, harnesses or workflows that no longer exist on main (evidence: `git grep` / `ls`); a rule still wanted that names a renamed thing gets the current name in one line.
- [ ] Wordy rows: a rule that takes ≥3 lines to say what one line can say becomes one line, same meaning and strictness; rule first, no history or rationale (the inventory row can keep a PR number).
- [ ] Update `quality/rules-inventory.json` (rows, overrides) and lower `quality/budgets.json` `rules.maxLines` to the new measured total.
- **Done when:** `node scripts/inventory-rules.mjs --check` passes; the total drops by ≥50 lines (773 → ≤723); the PR body has before/after totals per file, a table `removed/shortened line → why (gone: <evidence> / shortened: new line)`, and a statement that no rule still in force was weakened.
- **Lane:** text plus the inventory/budget files only; no `.github/workflows/**`, `scripts/**` code, `quality/gates.json`, `e2e/**`, `src/**`, `uikit/**`, `openspec/specs/**`. No gate behaviour change.
- **Browser check:** none (agent docs only, no UI).
- **UI kit:** none (no matching component)
