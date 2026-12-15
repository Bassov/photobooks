# polka-book-settings

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-book-settings
Status: done

## Scope

P37b of Designer Spec `rd-prod-w5` §8 (UI ref `uikit#/feature/book-settings`; D8: no interface size). Size and
Pages only; Show / Position / numbers, Print shop, the shop's line, warnings and material are P37c.

- [x] `src/polka/editor/slots/BookSettings.tsx` replaces the stand-in and draws `src/polka/cover/BookSettingsHost.tsx`
      (the kit's `BookSettings` through `src/polka/kitCover.ts`); `src/polka/cover/settingsModel.ts` (+ unit test):
      the book ↔ `BookSettingsValue`.
- [x] Page size: the eight sizes; a named size → `setTrim` the way the book is turned; W or H typed (50..500 mm,
      whole) → `Custom`; a wrong number stays in the field with the kit's line and writes nothing.
- [x] Orientation → `setTrim` with the sides swapped; off for a square.
- [x] Pages → `setPageCount`, least / most / step from the shop (`pageCountRange`), range words from the kit. Fewer
      pages: photos of removed spreads return to the tray, the kit's "Pages taken away" sentence says how many;
      `Undo` → `undoBook`.
- [x] Endpapers → `setEndpapersEnabled`.
- [x] Door: `cover/BookSettings/BookSettings` (and only what it needs that is not on the door yet) at the end of
      `COVER_MODULES` in `scripts/check-polka-tree.mjs` and the matching `export *` lines in `src/polka/kitCover.ts`.
- **Browser check:** `?ui=polka&testLibrary=1`, open Book settings through the view state: pick A4, type a W,
  turn the book, take pages away and Undo, switch endpapers.

Not here: the size button in `frame/barModel.ts` (open PR #1222 holds that hunk; the button line moves to P37c),
so e2e opens Book settings through the view state.

## Done when

`e2e/polka-book-settings.spec.ts` green: sizes (named size → trim, a turned book keeps its turn), Custom on a typed
W/H, a wrong number writes nothing and shows the kit's line, Orientation swap and off for a square, Pages step / min /
max from the shop, fewer pages → photos back in the tray + "Pages taken away" count + Undo restores, Endpapers
toggle; the sheet's rects match the kit page at 1440 (DOM measurements). `settingsModel` unit test: book → value →
ops round-trip for every mapped field. `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.

## Done

The door opens `cover/BookSettings/BookSettingsView` and `cover/settings`. `BookSettings` stays off the door
because it reads `demo/shops`, which T6 refuses; `cover/shop` stays off because its `cm` clashes with
`settings`. The app's strict tsc needed types-only fixes in `SizeGroup`, `PagesGroup` and `PrintGroup`.
`state/view.ts` has no Book settings opener (`EditorScreen.tsx` holds `settingsOpen`), so the e2e calls the bar's
`onSize` prop.
