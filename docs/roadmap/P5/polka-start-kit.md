# polka-start-kit

Tag: prep
Milestone: P5
Title: Bug: Polka: the kit's Start parts without demo data (second door src/polka/kitStart.ts)
Status: done

## Scope

Source: Designer Spec `rd-prod-w1` §3 and §10 row P04k (Owner Q-44, 2026-12-13); doors and checks as in `rd-prod-w0` §3. Nothing imports the new door yet (P04/P05/P06 do), so the app bundle and the present interface do not change.

- [x] `BookTile`: new prop `face?: ReactNode` drawn inside `.pk-book-cover` in place of the picture; `TileBook.cover` optional; the `isSample` → `CoverFace` branch moves to `start/demo/`; `BookTile.tsx` imports nothing from `cover/` or `sample/`.
- [x] `EmptyBook`, `FirstRun`: new prop `prints` (`{ src, tone, w, x, y, r }[]`), passed down by `FirstRun`; `PRINTS` stays in `start/demo/library.ts` and the demos pass it; `EmptyBook.tsx` imports nothing from `start/demo/` or `cover/photoTone`.
- [x] `StartBar`: props `menuOpen`, `onMenu`, `off?: readonly MoreAction[]`; the address reading (`scenarioOf`) and `ShortcutsSheet` move to a wrapper in `start/demo/` used by `FirstRunDemo`, `BooksDemo`, `UnsupportedDemo`; `MoreMenu` gets `off` the same way (only that prop; closed by props too if it reaches further).
- [x] `useFolderDrop` `onMakeBook(folder, data: DataTransfer)` (the kit ignores the second argument); `UnsupportedScreen/UnsupportedDemo.tsx` → `start/demo/UnsupportedDemo.tsx` (callers follow).
- [x] Door and checks: `src/polka/kitStart.ts` exactly the lines of Spec §3 (one per folder of `uikit/src/start/` except `demo`, `scenarios`, plus `BookTile/line`, `BooksHead/sort`, `BooksHead/search`, `UnsupportedScreen/texts`, `useFolderDrop`, `float`, `book/NoPhotosScreen/NoPhotosScreen`); `scripts/check-polka-tree.mjs` T1 takes it as a door with its own list (+ test: a Start folder with no line fails); `.dependency-cruiser.cjs` `door-takes-components` allows it, new rule `kit-start-stays-closed`; `knip.json` entry `src/polka/kitStart.ts!`; `uikit/src/start/README.md` (≤10 lines).
- **Done when:** `pnpm typecheck`, `pnpm uikit:typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, `pnpm test` green; every `e2e/kit-next-start-*.spec.ts` and kit spec covering `MoreMenu` passes with no edit and no new baseline; the `check:polka-tree` test shows the kitStart rule failing on its bad sample; dep-cruiser shows `kit-start-stays-closed` failing on a planted bad import (said in the PR body, then removed).
- **Hard nos:** no rendered element, class, attribute or CSS line changes; no interface size in `src/polka/` (D8); book faces stay Inter/Lora (D9); only the files of Spec §10 row P04k (`src/polka/` other than `kitStart.ts`, `src/main.tsx`, `src/App.tsx`, `uikit/src/{cover,design,masters,finish,book,kit}/**`, `uikit/src/frame/**` except `MoreMenu` untouched).
- **Browser check:** none (prep: the kit pages look the same; nothing reads the new door until `polka-start-first-run`).
- **UI kit:** `uikit/src/start/**` (props and data flow only), `uikit/src/frame/MoreMenu/` (`off` prop).

## Done note

The product's `exactOptionalPropertyTypes` now reads Start: 7 errors in `BookTile`, `BooksHead`, `FolderName`, `FirstRun`→`EmptyBook`, `UnsupportedScreen`→`StartScreen`, fixed types only. A print keeps `ratio` beside `{ src, tone, w, x, y, r }` (its box needs it). `UnsupportedScreen` keeps the plain `<StartBar menu={false} />` (no menu, so no wrapper). `NoPhotosScreen` passes no prints: its three, `display: none` there, left its DOM. `components-page` "The Books tile" passes `face` from `start/demo/face.tsx`. knip ignores `StartQuestion`'s kit-own `react-aria` import as it does `ToastRegion`'s.
