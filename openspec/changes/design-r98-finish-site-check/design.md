## Decisions

1. M293 cause: `useSiteFolder.choose` set the folder but the site run stayed `fail` in `finishRuns` (cleared only by
   `sheetClosed`). Fix: `choose` records the run's end standing when a folder is picked (`answered`); pure
   `siteRunAfterPick(run, answered)` turns that same end object to `rest`. A later run is a new object and shows. No
   write into `finishRuns` or the old stores: their other readers (toasts, the old dialogs) keep their behaviour.
   `choose` is the one setter, so first choose, `Change folder…`, choose after failure and Save-without-folder are
   all covered.
2. M294 cause: import keeps decoded pixel sizes in `bookStore.sessionMeta`; `preflight` reads only
   `book.assets[].widthPx`, so a folder-made book had no ppi issues while the tray (`getAssetPixelSizeSnapshot`)
   counted them. Fix: `withPixelSizes(book, sizeOf)` (pure) + `openBookForCheck()` in `src/editor/print/checkBook.ts`;
   both check callers (`useCheck.readOpenBook`, `startPrint.checkOpenBook`) use it. The worker and `placesOf` then
   see the same sized book. Structural sharing: unchanged assets keep identity; nothing new → same book.

## Touch-set & Test Plan

- Files: `src/polka/finish/{useSiteFolder.ts,siteModel.ts,SiteCard.tsx,useCheck.ts}`,
  `src/editor/print/{checkBook.ts,startPrint.ts}`; tests beside them; `src/core/print/finishCheck.test.ts`.
- Reuse: `getAssetPixelSizeSnapshot` (tray's source), `finishRuns` snapshot. UI: no new tokens or primitives; the
  kit's card parts (`OutcomeCard`, `OutcomeLine`, `Link`, `Starts`) and `CheckList` as they are.
- Unit: `siteRunAfterPick`, `useSiteFolder` (`answered` on pick / closed picker), `SiteCard` (fail → rest after a
  pick, later fail shows), `withPixelSizes` / `openBookForCheck`, `finishRows` from `preflight` on the folder record
  shape (150 / 100 and Generic, at-limit edges).
- e2e: `e2e/polka-finish-site-check.spec.ts` M293 (DOM + paint), M294 (rows, page, Show, tray count).
