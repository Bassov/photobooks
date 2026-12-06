## Implementation

- [ ] 1. `IconButton` `size={28}` (28 × 28, `--r-sm`, icon 16)
- [ ] 2. `demo/shopRules.ts`: the six sentences and `wrongOf`; 0 allowed for bleed, safe and cover numbers
- [ ] 3. `demo/shops.ts`: words, `ShopOpening`, `ShopEdit` on the picked shop (rename, duplicate, remove, fallback of `For new books`), `nextAfter`
- [ ] 4. `ShopCard`: rows kept by `useKept` with `wrongOf`, the message numbers; the "…" and its menu; the name field; Delete's question
- [ ] 5. `ShopList`: focus on the picked row or `New print shop` after Delete
- [ ] 6. Scenarios PS03–PS07
- [ ] 7. `e2e/kit-next-settings-shop-edit.spec.ts`

## Manual test scenarios

1. `#/full/settings-print-shops?scenario=Wrong values`: two outlined fields with their messages; typing a right value takes the message away.
2. `?scenario=The card's menu`: Rename, Duplicate, a rule, Delete…, right edges with the "…".
3. `?scenario=Rename` / `New print shop`: caret at the end / all selected; Enter keeps, Esc puts back.
4. `?scenario=Delete`: the question with its second sentence; `Delete print shop` leaves the none line and `For new books` reads Generic.
