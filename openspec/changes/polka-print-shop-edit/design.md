## Decisions

1. `shopEdit.ts` is pure. `keepNumber` writes, shows `Enter a number above 0.`, or puts the kept number back when the schema refuses or nothing changes (a table spine). It also holds `renameShop` and `nextAfter`, the product's copy of the kit demo's rule.
2. `shopModel.fromDraft` = `withNumbers` plus `parsePrintProfile`. The fields the card does not show stay byte-equal.
3. `ShopCardHost.tsx` is the kit `ShopCard` portalled into `.pk-set` as `.pk-set-card`, the kit's `card` slot DOM; `SettingsScreen` is read-only. A put-back remounts the card and focus returns to its field.
4. Each keep calls `savePrintProfile`, which sends `refreshPrintProfile` as the old dialog's Save does. That op is `notAStep`, so no own undo step.
5. `Shops.tsx` holds the picked id and the opening (as the kit demo does). Delete then picks `nextAfter`.
6. UI: the kit card only, so no new tokens; skill `ui-review` before push.

## Touch-set & Test Plan

| File                                         |
| -------------------------------------------- |
| `src/polka/settings/ShopCardHost.tsx`        |
| `src/polka/settings/shopEdit.ts`             |
| `src/polka/settings/shopEdit.test.ts`        |
| `src/polka/settings/shopModel.ts`            |
| `src/polka/settings/shopModel.test.ts`       |
| `src/polka/settings/sections/Shops.tsx`      |
| `src/polka/settings/sections/Shops.test.tsx` |
| `src/polka/kitSettings.ts`                   |
| `src/polka/kitSettings.test.ts`              |
| `uikit/src/settings/ShopCard/ShopCard.tsx`   |
| `scripts/check-polka-tree.mjs`               |
| `e2e/polka-print-shops.spec.ts`              |

- `ShopCard.tsx`: types only. The check's change is one `SETTINGS_MODULES` line (lane widened by the orchestrator).
- Tests: unit tests for keep / refuse / restore on every number and the name, the second-rule cases, and hidden fields byte-equal. e2e: S1, S3–S9, S11.
