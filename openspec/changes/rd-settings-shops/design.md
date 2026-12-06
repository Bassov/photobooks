## Decisions

1. One hook `useShops(start)` in `demo/shops.ts` (data, words, facts, copy names); `ShopList`, `ShopCard` are props-only. `SettingsDemo` (T2's lane) gets only the wiring: the hook, the column, the `card` slot; start type `SettingsStart & { shops?: ShopsStart }`, `state.ts` untouched.
2. Two `List`s: built in `selectionMode="none"` with `Duplicate`; own single-selected, picked row with `Icon right`; none: the 44 line, no card.
3. `NumberField` with `settingsRow` at 28; RAC commits on leave / Enter, the facts follow; an empty commit remounts with the kept value.
4. `For new books`: `Select` with two `ListBoxSection`s; PS09 `defaultOpen`.
5. `SettingsCard` class `pk-set-sheet`, tokens `--surface`, `--r-float`, `--hair`, `--shadow-contact`; head 30 with the name only ("…" is T5).

## Touch-set & Test Plan

| Path                                                                          | Why       |
| ----------------------------------------------------------------------------- | --------- |
| `uikit/next/src/settings/SettingsCard/SettingsCard.tsx`                       | card      |
| `uikit/next/src/settings/SettingsCard/SettingsCard.css`                       | card      |
| `uikit/next/src/settings/ShopList/ShopList.tsx`                               | list      |
| `uikit/next/src/settings/ShopList/ShopList.css`                               | list      |
| `uikit/next/src/settings/ShopCard/ShopCard.tsx`                               | shop card |
| `uikit/next/src/settings/ShopCard/ShopCard.css`                               | shop card |
| `uikit/next/src/settings/demo/shops.ts`                                       | state     |
| `uikit/next/src/settings/demo/SettingsDemo.tsx`                               | wiring    |
| `uikit/next/src/settings/scenarios/settings-print-shops/01-own.tsx`           | PS01      |
| `uikit/next/src/settings/scenarios/settings-print-shops/02-none.tsx`          | PS02      |
| `uikit/next/src/settings/scenarios/settings-print-shops/08-three.tsx`         | PS08      |
| `uikit/next/src/settings/scenarios/settings-print-shops/09-for-new-books.tsx` | PS09      |
| `e2e/kit-next-settings-shops.spec.ts`                                         | T4 checks |
| `e2e/kit-next-settings-page.spec.ts`                                          | built pin |

Tests: e2e only: boxes ±0.5, colours exact, one paint probe, facts after a kept number, `Duplicate` adds and picks, the card scrolls inside `.pk-set-scroll`.
