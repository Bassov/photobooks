## Implementation

- [ ] 1. `demo/shops.ts`: shops, numbers, words, facts line, copy names, `useShops`
- [ ] 2. `SettingsCard`, `ShopList`, `ShopCard` with their CSS
- [ ] 3. Wire Print shops into `SettingsDemo`; scenarios PS01, PS02, PS08, PS09
- [ ] 4. `e2e/kit-next-settings-shops.spec.ts`; T1's screen-list pin

## Manual test scenarios

1. PS01 at 1440 × 900: list and card in place; change `Bleed` to 6 and leave: the picked row reads `Bleed 6 mm`.
2. `Duplicate` on `Generic`: `Generic copy 2` is added last and picked, its card shows Generic's numbers.
3. PS02: the none line and `New print shop`, no card. PS09: the select is open with `Built in`, `Your own`.
