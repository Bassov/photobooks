# fv2-rules-dupes

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fv2-rules-dupes
Status: done

## Scope

Source: factory-v2 FV2-7 (rules ≤500 lines) and PR #1297 (rules inventory, `judgement` rows). Follows fv2-rules-trim (#1323), fv2-rules-script (#1327), fv2-rules-md-rows (#1331). Kind cfix. Not #1297 items 1–4 (lighthouse, stryker-full, e2e-flaky-resolve, codeql/dependency-review).

- [x] With `quality/rules-inventory.json` and the rule files it lists, find `judgement` rows whose meaning is stated in two or more files.
- [x] Per duplicate group: keep the rule in the one file the role that needs it reads; in the other files delete it, or leave one pointer line where the reader would otherwise miss it. The kept text is the strictest of the copies.
- [x] Update `quality/rules-inventory.json` (rows, overrides) and lower `quality/budgets.json` `rules.maxLines` to the new measured total.
- **Done when:** `node scripts/inventory-rules.mjs --check` passes; the total drops by ≥45 lines (838 → ≤793); the PR body has before/after totals per file and a table `group → kept in (file, role) → removed from`, each removed line mapped to a kept line.
- **Lane:** text plus the inventory/budget files only; no `.github/workflows/**`, `scripts/**` code, `quality/gates.json`, `e2e/**`, `src/**`, `uikit/**`, `openspec/specs/**`. No gate behaviour change.
- **Browser check:** none (agent docs only, no UI).
- **UI kit:** none (no matching component)
