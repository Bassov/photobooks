# fv2-kit-shelf-lint

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fv2-kit-shelf-lint
Status: done

## Scope

FV2-13 tail: fv2-kit-lint (#1378) left `uikit/src/shelf/**` out of the kit lint until fv2-kit-shelf-split (#1380) merged. Both merged; the shelf is linted like the rest of the kit.

- [x] `eslint.config.js` / `scripts/check-complexity.mjs`: `KIT_SHELF_IGNORE` gone (the complexity ignore, the CLI walk exclusion and its `KIT_RULE_DEBT` entries)
- [x] Shelf lint hits fixed in `uikit/src/shelf/**` without behaviour change (functions split, not baselined; the complexity baseline does not grow)
- **Done when:** `grep -n "KIT_SHELF_IGNORE\|uikit/src/shelf" eslint.config.js` prints nothing; `pnpm lint` exits 0; kit shelf e2e specs covering touched shelf files pass; the PR body lists the shelf hits and how each was handled
- **Browser check:** none (lint fixes with no behaviour change; kit shelf e2e cover it)
