# fv2-rules-script

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fv2-rules-script
Status: done

## Scope

FV2-7 item 7 (PR #1297 "Proposed follow-up deletion items"): for each `quality/rules-inventory.json` row of class `script`, verify the named enforcement (deny rule in `.claude/settings.json`, gate in `quality/gates.json` / `scripts/check-*`, lint rule, finalize step). Found → replace the rule text with one short line naming the gate, or delete it where a neighbouring line already names it. Not found → keep the text and reclassify the row `judgement`. Then update the inventory overrides and lower `quality/budgets.json` `rules.maxLines` to the new total. Text only: no gate behaviour changes; `docs/roadmap/RULES.md` is off limits (open #1325).

- [ ] Script rows checked; gate-backed text folded into gate pointers; rows without a gate reclassified `judgement`
- [ ] `quality/rules-inventory.json` overrides and `quality/budgets.json` `rules.maxLines` match the new total

## Done when

- `node scripts/inventory-rules.mjs --check` passes; total lower by ≥30 lines; PR body shows before/after per source and a row → gate table.
- No rule text removed whose enforcement could not be found (those are listed as reclassified).

- **Browser check:** N/A (agent docs only).
