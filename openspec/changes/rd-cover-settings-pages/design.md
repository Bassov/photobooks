## Decisions

1. The settings demo owns the book and reshapes it with rd-book's pure `bookOps`, then re-keys `BookDemo` (its frame keeps its spreads from its start and is off limits); the popover stands again without a fade, the focus on the Pages field.
2. The demo has its own toast queue and region: `Undo` puts the book and pages back.
3. `EndpapersContext` read by `FlatplanCell`: off, the endpaper cells are `hidden` (they keep their grid places, so rd-book's close-up still works) and keep their photo; the other cells FLIP in 240 ms while a copy of each leaving cell fades.
4. `BookSettings` splits into `PagesGroup` and `NumbersGroup`; `Start at` reuses `SizeGroup`'s wrong-number pattern. Kit primitives only, no new tokens.

## Touch-set & Test Plan

| Path                                                       | Why                             |
| ---------------------------------------------------------- | ------------------------------- |
| `uikit/next/src/cover/BookSettings/BookSettings.tsx`       | groups split, `again`           |
| `uikit/next/src/cover/BookSettings/PagesGroup.tsx`         | new: stepper, Endpapers         |
| `uikit/next/src/cover/BookSettings/NumbersGroup.tsx`       | new: Show off, Start at line    |
| `uikit/next/src/cover/BookSettings/SizeGroup.tsx`          | `focusFirst`                    |
| `uikit/next/src/cover/BookSettings/parts.tsx`              | `Row` `off`                     |
| `uikit/next/src/cover/BookSettings/BookSettings.css`       | off words, no fade again        |
| `uikit/next/src/cover/demo/SettingsDemo.tsx`               | book, toast, endpapers          |
| `uikit/next/src/cover/demo/settings.ts`                    | `START`, `takenText`            |
| `uikit/next/src/cover/scenarios/book-settings/05-pages.ts` | BS05–BS07                       |
| `uikit/next/src/pages/rd-cover.ts`                         | notes' edges                    |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.tsx`        | endpaper cells away             |
| `uikit/next/src/book/FlatplanCell/endpapers.ts`            | new: context, leave/return      |
| `uikit/next/src/book/Flatplan/useBookKeys.ts`              | arrows step over the cells away |
| `e2e/kit-next-cover-settings-pages.spec.ts`                | new check                       |

Tests: e2e only (kit, no unit harness): stepper ends + sign ink, three toasts + Undo, BS06, BS05 leave/return (animation durations + paint), BS07 off rows, Start at line + Esc.
