# rd-demo-settings

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-settings
Status: done

## Scope

Redesign program stage `rd-demo`, item X10 (after X5, X9): Settings' joins of the walk on `#/demo` of the new
kit, kit only, new tree `uikit/next/` only. Design: Designer spec `rd-demo` 4.5 (joins `toSettings`,
`backFromSettings`, `keepSettings`, `say` `hosting` and `leaves`; the "stays one" lines of the library's name,
hosting and the shop's name), 6 X4–X11, 7 X10. Owner decisions D8 (no interface size), D9, D10.11. Not here: the
gathering (X12), `Open site` and the site (X11).

- [x] `demo/joinsSettings.ts`: `backFromSettings()` (opened from Start: Start as it was; from the book: the book at
      the same place, the Finish sheet closed) and `keepSettings(patch)` (`session.settings`; a folder changed is
      the library's name and parent; hosting connected or forgotten is `finish.uploads.hosting`; an own print shop
      renamed renames the open book's shop); a book made starts with the shop `For new books` names
- [x] `SettingsPart` and SettingsDemo in the walk (props and callbacks only, nothing changes outside the demo): the
      section, the site's values, the hosting key, the print shops and the library folder start from the session
      and are kept through `keepSettings` from their change handlers; `Back` is `backFromSettings`; a key checked
      says `hosting`; the book's "…" › `Settings` opens Settings › Library with its way back to the book
- [x] Every link that leaves Polka (`settings/OutLink`'s `OutLink` and `OutCommand`) says `leaves` in the walk, its
      click prevented, the host from its `href`
- **Browser check:** `/uikit/next/#/demo?scenario=Whole%20book` the bar's "…" › `Settings`, `Change folder…` ›
  `Choose a folder…`, `‹ Back to the book`: the same whole book; `‹ Books`: the address reads `Albums`.
- **Done when:** new `e2e/kit-next-demo-settings.spec.ts` green: one test per join walked by the product's own
  controls (Start's "…" › Settings and back to Books; the book's "…" › Settings and back to the same place;
  Finish's `Connect hosting` › a key connected › back: the book, the sheet closed, Publish connected; hosting
  forgotten → Publish reads `Connect hosting`; notes `hosting` and `leaves`), "stays one" (the library changed in
  Settings › Library → Start's address; the shop for new books changed in Settings → a new book's Finish facts);
  no console error on any walked place. `e2e/kit-next-settings-*`, `e2e/kit-next-demo-*` stay green.
