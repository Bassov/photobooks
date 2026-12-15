## Implementation

- [x] 1. Door lines `ShopList`, `shops`, `shopRules` (kitSettings.ts, its test, `SETTINGS_MODULES`).
- [x] 2. `shopModel.ts` + round-trip unit test (`shopModel.test.ts`).
- [x] 3. `sections/Shops.tsx` on the store; Print shops listed (`Shops.test.tsx`, `sections.test.ts`).
- [x] 4. e2e `polka-print-shops.spec.ts`: S1, S2, S9, PS09, S11 (1024, 900, 480).

## Manual test scenarios

1. `?ui=polka`, a library chosen, Settings → Print shops: Generic built in, the none line.
2. Duplicate Generic twice: `Generic copy`, `Generic copy 2`, the last picked; New print shop: picked.
3. For new books → Generic copy; reload: kept.

`pnpm agent manual-qa` (2026-12-15): problem (harness): 1–3 time out on `start-session`, the welcome header
intercepts the click (the old shell's welcome, not `?ui=polka`). Covered by `e2e/polka-print-shops.spec.ts`
(7 passed locally: S2 ↔ 1, S9 ↔ 2, PS09 ↔ 3). ui-review: no finding (kit `ShopList` unchanged, parity at 1440,
1024, 900, 480).
