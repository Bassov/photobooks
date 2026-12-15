## Decisions

1. Door: `cover/BookSettings/BookSettingsView` and `cover/settings` go at the end of `COVER_MODULES` (`scripts/check-polka-tree.mjs`, the T1 list) and in `kitCover.ts`. `BookSettings` stays out because its wrapper imports `demo/shops`, which T6 refuses. `cover/shop` stays out because its `cm` clashes with `settings`; `Shop` is read off `BookSettingsViewProps`.
2. `settingsModel.ts` is pure. `valueOf` maps the book to the kit's value: whole mm, a named size when the sides match it either way, and a typed Custom kept while its W × H still match. `opsOf` maps changed fields to `setTrim` / `setPageCount` / `setEndpapersEnabled`. `shopOf` and `pagesRange` turn the print profile and `pageCountRange` into the kit's `Shop` and `PagesRange`. P37c's fields read the kit's `REST` and write nothing.
3. `BookSettingsHost.tsx` reads `bookStore` and dispatches the ops. Fewer pages: the photos counted are `unplacedAssetIds` after the op minus before; `say({ text: takenText(…), undo: undoBook })`.
4. Anchor: the host gives React Aria's `PopoverContext` `{ triggerRef: the bar's .pk-size, isOpen: true, onOpenChange }`. Esc or a click outside closes it.
5. The look is all the kit's (`pk-bs`); no new tokens. `ui-review` runs before push.

## Touch-set & Test Plan

| path                                          |
| --------------------------------------------- |
| `src/polka/cover/settingsModel.ts`            |
| `src/polka/cover/settingsModel.test.ts`       |
| `src/polka/cover/BookSettingsHost.tsx`        |
| `src/polka/cover/BookSettingsHost.test.tsx`   |
| `src/polka/editor/slots/BookSettings.tsx`     |
| `src/polka/kitCover.ts`                       |
| `src/polka/kitCover.test.ts`                  |
| `scripts/check-polka-tree.mjs`                |
| `e2e/polka-book-settings.spec.ts`             |
| `uikit/src/cover/BookSettings/SizeGroup.tsx`  |
| `uikit/src/cover/BookSettings/PagesGroup.tsx` |
| `uikit/src/cover/BookSettings/PrintGroup.tsx` |

- Kit rows: types only (`| undefined`, conditional spreads), which the app's strict tsc needs for the door.

- Unit: a round-trip for every mapped field; the host's ops and its toast.
- e2e (1440): the Done-when list, plus the Size and Pages rows' rects against the kit's `Book settings` scenario (≤ 0.5 px).
