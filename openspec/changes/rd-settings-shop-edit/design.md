## Decisions

1. The card's commands travel on the picked shop (`useShops`), so T3's `SettingsDemo` stays untouched.
2. Numbers are kept by T2's `useKept` with `check = wrongOf` (pure `demo/shopRules.ts`, the value against the other kept numbers); Esc redraws the field and refocuses it.
3. D10.11: cross rules also check the field typed (`Fewest`, `Smallest`, `Warn under`, an even `Step`); `minValue` 0 everywhere.
4. Rename and a new shop's name: kit `TextField` + `useKept`; Enter / Esc focus the "…".
5. Delete: `ui/Dialog tone="loss"` on a local overlay state; after it `ShopList` focuses the picked row or `New print shop`.

## Touch-set & Test Plan

| Path                                                                   | Why                        |
| ---------------------------------------------------------------------- | -------------------------- |
| `uikit/next/src/ui/IconButton/IconButton.tsx`                          | size 28                    |
| `uikit/next/src/ui/IconButton/IconButton.css`                          | size 28                    |
| `uikit/next/src/settings/demo/shopRules.ts`                            | sentences                  |
| `uikit/next/src/settings/demo/shops.ts`                                | commands, words            |
| `uikit/next/src/settings/ShopCard/ShopCard.tsx`                        | menu, name, rows, question |
| `uikit/next/src/settings/ShopCard/ShopCard.css`                        | numbers                    |
| `uikit/next/src/settings/ShopList/ShopList.tsx`                        | focus                      |
| `uikit/next/src/settings/scenarios/settings-print-shops/03-wrong.tsx`  | PS03                       |
| `uikit/next/src/settings/scenarios/settings-print-shops/04-menu.tsx`   | PS04                       |
| `uikit/next/src/settings/scenarios/settings-print-shops/05-rename.tsx` | PS05                       |
| `uikit/next/src/settings/scenarios/settings-print-shops/06-new.tsx`    | PS06                       |
| `uikit/next/src/settings/scenarios/settings-print-shops/07-delete.tsx` | PS07                       |
| `e2e/kit-next-settings-shop-edit.spec.ts`                              | e2e                        |

- Reuse: `useKept`, `Menu`, `Dialog`, `NumberField`, `TextField`, `settingsRow`; tokens `--r-sm`, `--tint-on`.
- Tests: e2e only (the kit has no unit lane): PS03–PS07 boxes, messages, keys, focus, menu paint.
