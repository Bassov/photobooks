# fv2-rules-md-rows

Tag: lite
Milestone: P5
Title: The 3 script rows of docs/roadmap/RULES.md → the gate that enforces them (FV2-7)
Status: done

## Scope

Source: PR #1327 body (fv2-rules-script), "These 3 `docs/roadmap/RULES.md` `script` rows are left for a later pass". Same method as #1327 (FV2-7). Kind cfix.

- [x] Verify the enforcement of each row: `at-most-two-failed-local-push` (pre-push hook + `agent finish` push budget), `titles-and-tags-live-in-both` (`pnpm roadmap check`), `lf-line-endings-only-gitattributes-sets` (`.gitattributes`).
- [x] Where it exists, replace the rule text with one short line naming the gate, or delete it where a neighbouring line already names it; where it does not, keep the text and reclassify the row `judgement`.
- [x] Update `quality/rules-inventory.json` overrides and lower `quality/budgets.json` `rules.maxLines` to the new total.
- [x] Keep the #1325 line about the scheduled full e2e in `integration.yml` unchanged.
- **Done when:** `node scripts/inventory-rules.mjs --check` passes; `script` rows of RULES.md go 3 → 0; the PR body shows the before/after total and a row → gate table; no rule text whose enforcement could not be found is removed.
- **Browser check:** none (agent docs only, no UI).
- **UI kit:** none (no matching component)
