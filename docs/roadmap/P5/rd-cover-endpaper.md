# rd-cover-endpaper

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-endpaper
Status: done

## Scope

Redesign program stage `rd-cover`, item C9 (Owner 2026-12-05): the Endpaper screen in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-cover` (`34`, 4.5) and `rd-cover-2` (`34c`, `41` row 4, 4.6) and the Designer spec `rd-cover` (§2, §3 `EndpaperSheet`, `EndpaperBar`, `BarSwitch`, §4.5, §4.8, §5 EP01, EP04, EP07, §6 C9, §7 C9) with the addendum `rd-cover-2` (words by `wordsOn`, EP09–EP11). Owner decisions D8 (no interface size), D9, D10. After C2 `rd-cover-screen`, C21 `rd-cover-tone`, C3 `rd-cover-bar`, R1 `SpreadBar`, F3 `Switch`. The endpaper's photo is C10's (a clean `photo` slot is left).

- [x] `cover/EndpaperSheet/` (1384 × 519 at (28, 132) on a 1440 × 900 window, lifted, radius 2; both halves the book's colour at 72 % on white; the engine's fold 110.72 wide; `Drop a photo here, or leave the endpaper plain` 11 / 1 centred in the right half, ink at 62 % or at full strength in ink or light by `wordsOn(tintOf(colour))`; the notes at 25 % and 75 %, front and back wording; the sheet a button `Front endpaper, plain`)
- [x] `cover/EndpaperBar/` and `cover/BarSwitch/` (389 × 48 at x 525.5: the pager `Front endpaper` / `Back endpaper` 150 wide, a rule, the 202 × 32 switch `Same on back endpaper` / `Same as front endpaper`, one setting for both)
- [x] the `endpaper` view of the Cover demo: pager order Cover › Front endpaper › 1–2 … last pages ‹ Back endpaper (the Cover's back arrow and the back endpaper's forward arrow off); the whole book's Endpaper cells open the screens and take the book's colour as the Cover bar sets it; scenarios EP01, EP04, EP07, EP09, EP10, EP11
- [x] `e2e/kit-next-cover-endpaper.spec.ts`
- **Browser check:** `/uikit/next/#/full/endpapers?scenario=Plain` at 1440 × 900: the sheet 1384 × 519 at (28, 132) in `#7d9d95` with the fold and the words at y 386 in the right half; `Glued inside the front cover` and `The first leaf of the book` under it; the bar 389 × 48; `Plain, dark book` shows light words on `#5c5c5e`
- **Done when:** `e2e/kit-next-cover-endpaper.spec.ts` green (EP01, EP04, EP07, EP09–EP11 with the Spec's numbers ≤ 0.5 px, colours exact, one paint check of the tint and the words); every `e2e/kit-next-cover-*.spec.ts` and `kit-next-pages.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
- Left for C10 `rd-cover-endpaper-photo`: Enter on the focused Endpaper cells (the cell's link role and key live in rd-book's `FlatplanCell`, B3's lane); the spread pager's arrows into the endpapers (the frame's `SpreadBar` pager takes no handlers)
