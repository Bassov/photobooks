# polka-book-settings-print

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-book-settings-print
Status: done

## Scope

P37c of Designer Spec `rd-prod-w5` §8 (UI ref `uikit#/feature/book-settings`; D8: no interface size, S9 not
applicable). After P37b `polka-book-settings` (#1229) and P37a `polka-page-number-place` (#1157).

- [ ] `src/polka/cover/settingsModel.ts` (+ unit test), `BookSettingsHost.tsx`: `Show`, `Position` →
      `setBookPageNumbers` (Show reads on when any master shows numbers; off keeps the four rows' values);
      `Start at`, `Format`, `Skip first page` → `setPageNumbering` (`1 2 3` = `decimal`, `i ii iii` = `lower-roman`,
      `I II III` = `upper-roman`; 1 to 999).
- [ ] `Print shop`: `Built in` and `Your own` from `printProfilesStore`, names without a middot; a pick →
      `setPrintProfile` (takes the shop's bleed, D4); the shop's line `Bleed 3.175 mm, safe 12.7 mm` by the kit's
      `shopLine`.
- [ ] Warnings: `printIssues` → the kit's six sentences through new `src/polka/cover/shopWords.ts`
      (`unknown-profile`, `trim-width`, `trim-height`, `bleed`, `pages-below-min`, `pages-above-max`, kit order);
      `profileText.ts` not edited.
- [ ] `Cover material`, `Lamination` → `setCoverStyle { material }`, `{ finish }`, one undo step each.
- [ ] The word is `Print shop` everywhere, the undo step too (one line in `frame/stepWords.ts`). No cm/mm switch,
      no link to Settings; Orientation stays the kit's segmented control.
- [ ] The size button: one line in `frame/barModel.ts` (`'size'` out of `BAR_OFF`); it opens Book settings, the
      popover on the button, focus on `Page size`; a size picked changes the bar's `W × H cm` at once; Esc closes
      and focus returns to the size button.
- **Browser check:** `?ui=polka&testLibrary`, click the size button: turn page numbers off and on, Inner, Start at
  5, `i ii iii`; pick a shop of your own, read its line and warnings; change material and lamination and undo each;
  Esc.

Lane: own `src/polka/cover/{BookSettingsHost.tsx,settingsModel.ts,shopWords.ts}` + tests,
`src/polka/editor/slots/BookSettings.tsx`, `e2e/polka-book-settings-print.spec.ts`, `e2e/polka-book-settings.spec.ts`
(the size button replaces the fiber opening), one line each in `frame/barModel.ts` and `frame/stepWords.ts`. Off
limits: the rest of `frame/**`, `EditorScreen.tsx`, `spread/**`, `src/core/**`, `uikit/**` (types-only fixes
allowed), every `check-polka-tree.mjs` line but the `COVER_MODULES` end.

## Done when

`e2e/polka-book-settings-print.spec.ts` green, through the size button: S1 the popover's rect on the size button,
focus on `Page size`; S2 a size picked changes the bar's `W × H cm`; S4 page numbers off keeps the values, `Inner`
moves the number on every spread (paint check); S5 "Print shop list", "A shop the book does not fit", "Two
warnings", "Shop not in this library": the kit's sentences word for word, the shop's line `Bleed 3.175 mm, safe
12.7 mm`; S6 material and lamination one undo step each, the shop pick's undo says `Print shop`; S7 a short window:
the popover scrolls inside; S8 Esc closes, focus back on the size button. `settingsModel` + `shopWords` unit tests:
every mapped field round-trips; the six issues map to the kit's sentences in the kit's order. `pnpm typecheck`,
`pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
