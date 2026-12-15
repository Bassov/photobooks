## Implementation

- [x] 1. Open the kit `ShopCard` door (`kitSettings.ts` + test, the check's `SETTINGS_MODULES` line, kit types only). Evidence: `src/polka/kitSettings.test.ts` (18 modules).
- [x] 2. `shopModel.fromDraft` + `shopEdit.ts` (keepNumber, renameShop, nextAfter, store edits) with unit tests. Evidence: `src/polka/settings/shopEdit.test.ts`, `shopModel.test.ts` (fromDraft).
- [x] 3. `ShopCardHost.tsx` + `Shops.tsx`: the card, keep, rename, duplicate, delete, new shop's name in hand. Evidence: `src/polka/settings/sections/Shops.test.tsx` (card block).
- [x] 4. e2e `polka-print-shops.spec.ts`: S1, S3–S9, S11, PS06, PS08 for the card. Evidence: 13 passed locally.

## Manual test scenarios

1. Print shops: duplicate Generic, change `Smallest page side` to 0 and Tab (message, nothing kept), then to 150 and Tab (kept); rename; delete.
2. No shop of one's own: no card, the none line.
3. Three of one's own in a 700-high window: Settings scrolls under the bar, not the document.
