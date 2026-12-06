## Decisions

1. `SizeList`: the kit `Select`'s rows (`pk-list-row`, `ListBoxRule`, tick) plus a measure at the right; existing kit tokens only (`--ink-2`, `--hair`, `--fill`, `--ink`).
2. Measures and the top bar in cm, one decimal, no trailing zero; the list writes them the way the book is turned (landscape long side first).
3. A wrong number (not a whole 50–500, or empty) is a draft shown in the field (`isInvalid`) with `FieldMessage` under the row; the book keeps its last good size. Esc in W/H with a draft or uncommitted text restores and the popover stays; otherwise Esc closes it (C11).
4. Square (W = H) turns Orientation off; a typed number sets `Custom` and the turn by its shape.
5. The top bar follows: `SettingsDemo` feeds `BookDemo` a book whose `size` comes from W × H (no TopBar edit).

## Touch-set & Test Plan

| Path                                                               | Why                        |
| ------------------------------------------------------------------ | -------------------------- |
| `uikit/next/src/cover/SizeList/SizeList.tsx`                       | rows with measures         |
| `uikit/next/src/cover/SizeList/SizeList.css`                       | 232 list, measure          |
| `uikit/next/src/cover/BookSettings/BookSettings.tsx`               | the Size group's slot      |
| `uikit/next/src/cover/BookSettings/SizeGroup.tsx`                  | size rules, draft, Esc     |
| `uikit/next/src/cover/BookSettings/parts.tsx`                      | Group, Row shared          |
| `uikit/next/src/cover/BookSettings/BookSettings.css`               | message line               |
| `uikit/next/src/cover/demo/settings.ts`                            | sizes, `measure`, `cm`     |
| `uikit/next/src/cover/demo/SettingsDemo.tsx`                       | size follows, start fields |
| `uikit/next/src/cover/scenarios/book-settings/01-book-settings.ts` | drop `size`                |
| `uikit/next/src/cover/scenarios/book-settings/03-page-size.ts`     | BS03, BS04                 |
| `e2e/kit-next-cover-settings-size.spec.ts`                         | C12 checks                 |

Tests: e2e only (happy: list box, measures, pick → W × H and top bar; interact: typed → Custom, swap, square off, wrong number + paint, Esc; empty: N/A).
