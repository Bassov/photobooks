## Decisions

1. The kit draws the warnings from the value and the shops, so the product feeds both from `printIssues`: the
   value's bleed is the book's own, each shop's bleed the book's clamped into it (the bleed warning fires exactly
   on the `bleed` issue); sides and pages share the profile's limits.
2. `shopWords.ts`: on `unknown-profile` the value names the book's shop id, so the kit says its one sentence;
   `shopWords(issues, name)` writes the six issues as the kit's sentences in its order, pinned against the drawn
   warnings in the host test.
3. Shops: built-ins, then `printProfilesStore`'s customs, names without a middot; a book resolved from its snapshot
   stays listed as its own shop.
4. `stepWords` `setPrintProfile: 'Print shop'`; `BAR_OFF` drops `'size'` (EditorScreen's `onSize` opens the host).
   No new door line.
5. UI: the kit part `BookSettingsView` only, no new tokens; skill `ui-review` before push. N/A: security, workers.

## Touch-set & Test Plan

| File                                           | Why                          |
| ---------------------------------------------- | ---------------------------- |
| `src/polka/cover/settingsModel.ts`             | numbers, shops, material     |
| `src/polka/cover/settingsModel.test.ts`        | round-trips                  |
| `src/polka/cover/shopWords.ts`                 | issues → shop key, sentences |
| `src/polka/cover/shopWords.test.ts`            | six issues, order            |
| `src/polka/cover/BookSettingsHost.tsx`         | store shops, issues          |
| `src/polka/cover/BookSettingsHost.test.tsx`    | drawn warnings = `shopWords` |
| `src/polka/editor/frame/barModel.ts`           | size on                      |
| `src/polka/editor/frame/barModel.test.ts`      | pin                          |
| `src/polka/editor/frame/Bar.test.tsx`          | size button pin              |
| `src/polka/editor/frame/stepWords.ts`          | `Print shop`                 |
| `src/polka/editor/frame/stepWords.test.ts`     | pin                          |
| `e2e/fixtures/polkaBookSettings.ts`            | open, seed shops, spread     |
| `e2e/polka-book-settings-print.spec.ts`        | S1, S2, S4–S8                |
| `e2e/polka-book-settings.spec.ts`              | opens by the size button     |
| `e2e/polka-editor-bar.spec.ts`                 | size button on               |
| `e2e/polka-editor-frame.spec.ts`               | tab order with size          |
| `docs/roadmap/P5/polka-book-settings-print.md` | item                         |

`slots/BookSettings.tsx` stays untouched. e2e seeds library shops and an unknown-shop book in OPFS, then reloads.
