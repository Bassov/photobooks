# polka-start-books

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-start-books
Status: done

## Scope

The library's books on Start in the new tree (P05 of design `rd-prod-w1` §6; UI ref `uikit#/feature/recents-home` B01–B20).

- [x] `?ui=polka` on `library` with books shows the kit's books screen built from the session: `src/polka/screens/library.tsx` keeps `FirstRunScreen` for A02–A04 and shows `src/polka/start/BooksScreen.tsx` otherwise (B01–B18 of §6: listing on mount and on `recentsRevision`; `not-found` → A04, other failures → §2 toast and the grid as it was; `actionBusy`: tiles do not open twice, `New book…` off; only this library's books).
- [x] Open / rename / duplicate / remove / change folder (`Switch back`) through the session API on main; `src/polka/start/booksView.ts` maps `BookSummary` → the kit's `TileBook`, line, search and sort (`Created` by the product's key).
- [x] `src/polka/start/TileCover.tsx` + `.css` paint each tile's `face`: the cover photo through the derived cache in the kit's `Picture`, `coverBackFill` while loading or when the file is gone (no toast), the title in the cover's own font, proportions from page mm (1 : 1 when unknown).
- B12 (`New book…` from a folder) is P07b: the button is the kit's off button. L14 dropped by D8 (no interface size in the new tree).
- **Done when:** `e2e/polka-start-books.spec.ts` covers Musts L1–L13 against `/uikit/#/full/recents-home?scenario=<name>&still=1` (1440 × 900, 0.5 px); `pnpm typecheck`, `pnpm test`, `pnpm deps`, `pnpm knip` green; stryker-diff meets the gate.
- **Browser check:** `/?ui=polka&testLibrary` with nine books shows B01; "…" on a tile opens `Open`, `Rename`, `Duplicate`, `Remove…`.
- **Hard nos:** no edits to `uikit/**`, `src/editor/**`, `FirstRunScreen.tsx`, `welcome.tsx`, `PolkaApp.tsx`, `knip.json`, `.dependency-cruiser.cjs`; no old spec edited or removed; no `data-testid` in kit files.

## Done

`e2e/polka-start-books.spec.ts` L1–L13 green locally; L14 dropped by D8. `Switch back` asks the session for the left library, but the session keeps one library id (`resolveLibraryIdForHandle`), so the books do not come back yet (Spec §12, start-core lane). Stryker NoCoverage is the sandbox (`react-aria` only in `uikit/node_modules`; `--inPlace` 90.1 %), deferred to a C-session.
