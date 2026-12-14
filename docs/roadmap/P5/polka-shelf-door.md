# polka-shelf-door

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-shelf-door
Status: done

## Scope

`[prep]` KH0 of `rd-prod-w8` (spec §2 R1, R2, §3 door paragraph and KH0 row; lane `kit-shelf`, KH0 → KH7). No pixel
changes, no `uikit/**` edit, no kit e2e edited. Off limits: `uikit/**`, `src/polka/screens/**`,
`src/polka/editor/**`, `src/polka/kitSettings.ts`, `src/core/**`, `src/editor/**`.

- [x] A second tree `src/shelf/` with its door `src/shelf/kit.ts`: one `export * from` line per module of
      `uikit/src/shelf/site/` that T6 and the app's `tsc -b` pass today (`arrive`, `brand`, `fullscreen`, `play`,
      `root`, `toast`). Held back of the Spec's twelve: `map`, `reader`, `reading`, `shelf`: each reaches
      `engine.ts` → `book/SpreadPaper/paperTone` → `cover/demo/tone` (a `demo/` file, and `cover/`), and the last
      three `sample/photos` through `book3d` (KH1 drops that import); `row`, `zoom`: the app's strict `tsc -b`
      (`noUncheckedIndexedAccess`) refuses them (`row.ts:62–79`, `zoom.ts:162`) and `uikit/**` is off limits here.
      A KH item that edits `uikit/src/shelf/site/` adds their lines once they pass. `src/shelf/kit.css`: one `@import` of the kit's `styles/tokens.css`.
- [x] `src/polka/kitShelf.ts`: an empty door (its `PreviewBook/preview` and `frame/Preview` lines come with KH4).
- [x] `scripts/check-polka-tree.mjs`: T1 and T2 take `src/shelf/**` as a second tree (classes `ps-`, `pk-`, `is-`;
      T3–T5 stay the polka tree's); T1 refuses a `src/shelf` import of `src/polka/`, `src/ui/`, `src/editor/`; both
      doors are module doors (T1) and closed doors (T6): closure in `uikit/src/` `shelf/site/`,
      `shelf/PreviewBook/preview.*`, `core/arrival.*`, `book/SpreadPaper/paperTone.*`, and for `kitShelf.ts`
      `frame/Preview/`; never `demo/`, `scenarios/`.
- [x] `.dependency-cruiser.cjs`: `kit-through-the-door` lets both doors through; one `door-takes-components` rule
      per door; `shelf-own-tree`: `src/shelf` takes nothing from `src/polka`, `src/ui`, `src/editor`. `knip.json`:
      both doors as entries. `src/polka/README.md`: one line.
- **Browser check:** none (no UI; nothing imports the doors yet).

## Done when

- `check-polka-tree.test.mjs`: a `src/shelf` file importing `src/polka`/`src/ui`/`src/editor` is refused; a
  `src/shelf/kit.ts` line reaching `shelf/demo/` or `scenarios/` is refused (T6); `src/shelf/kit.test.ts`: each door
  line resolves and the door re-exports exactly those modules.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; `e2e/kit-next-shelf-long-row.spec.ts`
  passes unedited; no pixel change.

## Done

- 2026-12-14: the site's door with 6 lines (`arrive`, `brand`, `fullscreen`, `play`, `root`, `toast`); held back
  `map`, `reader`, `reading`, `shelf` (T6: `engine` → `paperTone` → `cover/demo/tone`, `book3d` → `sample/`) and
  `row`, `zoom` (app strict `tsc -b`); `kit.css` (tokens); empty `kitShelf.ts`; check-polka-tree second tree, two
  doors, shelf-tree import refusal; depcruise door rules + `shelf-own-tree`; knip entries; README line.
