## Decisions

1. `EmptyBook` takes `prints: readonly LoosePrint[]` (`{ src, tone, ratio, w, x, y, r }`: `ratio` kept, the print's box needs it); `FirstRun` and `UnsupportedScreen` pass an optional `prints` down (default none); `PRINTS` in `start/demo/library.ts` carries `tone: toneOf(src)`.
2. `BookTile` draws `face ?? <Picture src={book.cover}>`; the sample's `CoverFace` comes from `start/demo/face.tsx` (`sampleFace`), used by `BooksDemo` and the components page's "The Books tile".
3. `StartBar` is pure (`menuOpen = false`, `onMenu`, `off`, `ref` to its header). `start/demo/DemoStartBar.tsx` reads the scenario's `barMenu` and mounts `ShortcutsSheet` (a portal into `.pk-start`, so the DOM is the same). `UnsupportedScreen` keeps `<StartBar menu={false} />`: no menu, no wrapper needed.
4. `MoreMenu` `off` joins `disabledKeys`. It imports `ui/` only, and `kit-start-stays-closed` covers it too.
5. T1 checks `kitStart.ts` with the same door-line routine as `kit.ts` (foreign, twice, order, missing); its list is the Start folders (minus `demo`, `scenarios`) then the Spec's extras. The order check skips lines the file lacks, so a missing line is one finding.
6. The product's `exactOptionalPropertyTypes` now reads the Start parts: fixed types only as P02 did (a default `false`, `| undefined`, or the attribute passed only when set) in `BookTile`, `BooksHead`, `FolderName`, `EmptyBook`, `StartScreen`; knip ignores `StartQuestion`'s kit-own `react-aria` import (unlisted) as it does `ToastRegion`'s.

## Touch-set & Test Plan

| Path                                                                              | Why                                                                                     |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `uikit/src/start/BookTile/BookTile.tsx`                                           | `face`, optional `cover`                                                                |
| `uikit/src/start/EmptyBook/EmptyBook.tsx`                                         | `prints` prop                                                                           |
| `uikit/src/start/FirstRun/FirstRun.tsx`                                           | passes `prints`                                                                         |
| `uikit/src/start/StartBar/StartBar.tsx`                                           | pure bar, `off`                                                                         |
| `uikit/src/start/useFolderDrop.ts`                                                | `onMakeBook(folder, data)`                                                              |
| `uikit/src/start/UnsupportedScreen/UnsupportedScreen.tsx`                         | passes `prints`                                                                         |
| `uikit/src/start/UnsupportedScreen/UnsupportedDemo.tsx`                           | moves to `demo/`                                                                        |
| `uikit/src/start/demo/UnsupportedDemo.tsx`                                        | moved demo, passes `PRINTS`                                                             |
| `uikit/src/start/demo/DemoStartBar.tsx`                                           | address + Shortcuts sheet                                                               |
| `uikit/src/start/demo/face.tsx`                                                   | sample cover face                                                                       |
| `uikit/src/start/demo/library.ts`                                                 | `PRINTS` with tone                                                                      |
| `uikit/src/start/demo/FirstRunDemo.tsx`                                           | wrapper, `prints`                                                                       |
| `uikit/src/start/demo/BooksDemo.tsx`                                              | wrapper, `face`                                                                         |
| `uikit/src/start/scenarios/recents-home/18-more-menu.tsx`                         | `BarMenuState` path                                                                     |
| `uikit/src/start/scenarios/unsupported-browser/01-another-browser.tsx`            | `UnsupportedState` path                                                                 |
| `uikit/src/start/scenarios/unsupported-browser/02-folder-access-off.tsx`          | `UnsupportedState` path                                                                 |
| `uikit/src/start/scenarios/unsupported-browser/03-phone.tsx`                      | `UnsupportedState` path                                                                 |
| `uikit/src/start/scenarios/unsupported-browser/04-browser-not-known.tsx`          | `UnsupportedState` path                                                                 |
| `uikit/src/start/scenarios/unsupported-browser/05-phone-390-wide.tsx`             | `UnsupportedState` path                                                                 |
| `uikit/src/start/scenarios/unsupported-browser/06-another-browser-390-wide.tsx`   | `UnsupportedState` path                                                                 |
| `uikit/src/start/scenarios/unsupported-browser/07-folder-access-off-880-wide.tsx` | `UnsupportedState` path                                                                 |
| `uikit/src/start/BooksHead/BooksHead.tsx`                                         | product type flags                                                                      |
| `uikit/src/start/FolderName/FolderName.tsx`                                       | product type flags                                                                      |
| `uikit/src/start/StartScreen/StartScreen.tsx`                                     | product type flags                                                                      |
| `uikit/src/start/README.md`                                                       | door rule                                                                               |
| `uikit/src/frame/MoreMenu/MoreMenu.tsx`                                           | `off`                                                                                   |
| `uikit/src/pages/rd-start.ts`                                                     | moved demo path                                                                         |
| `uikit/src/demo/parts/UnsupportedPart.tsx`                                        | moved demo path                                                                         |
| `uikit/src/components-page/sections/462-picture-wait.tsx`                         | passes `face`                                                                           |
| `src/polka/kitStart.ts`                                                           | second door                                                                             |
| `src/polka/kitStart.test.ts`                                                      | door re-exports                                                                         |
| `scripts/check-polka-tree.mjs`                                                    | gate: T1 second door (stricter)                                                         |
| `scripts/check-polka-tree.test.mjs`                                               | missing Start line fails                                                                |
| `.dependency-cruiser.cjs`                                                         | gate: door allow + `kit-start-stays-closed` (stricter)                                  |
| `knip.json`                                                                       | gate: entry `src/polka/kitStart.ts!`; `StartQuestion` unlisted (kit's own `react-aria`) |

Tests: unit for the door (re-exports equal the modules) and T1; e2e `kit-next-start-*`, `kit-next-book-no-photos`, MoreMenu specs unedited.
