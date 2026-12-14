# Start

- The product imports this folder (all but `demo/` and `scenarios/`) through `src/polka/kitStart.ts`, one line per folder, so it must pass the product's type check (`pnpm typecheck`) as well as the kit's.
- Data comes by props, never from `demo/`: books, covers (`BookTile` `face`), the loose prints (`EmptyBook` / `FirstRun` `prints`), the bar's menu (`StartBar` `menuOpen`, `onMenu`, `off`).
- A part imports only `ui/`, other Start parts, `core/arrival`, `core/brand` and `frame/MoreMenu/` (dependency-cruiser `kit-start-stays-closed`).
- The kit's pages live in `demo/`: sample library, scenario reading (`DemoStartBar`), the Shortcuts sheet, `UnsupportedDemo`.
- A new Start folder needs its line in `kitStart.ts` (`pnpm check:polka-tree` T1).
