## Decisions

1. Six door lines, not twelve: T6 refuses `map`, `reader`, `reading`, `shelf` today (`engine.ts` → `book/SpreadPaper/paperTone` → `cover/demo/tone`; `book3d` → `sample/photos`); the app's strict `tsc -b` refuses `row`, `zoom`. Same as KS0: hold the line back, name it.
2. One check script, two trees: `TREES = [src/polka, src/shelf]`. A file's tree decides its class prefixes (T2). T3–T5 stay polka-only; T1 and T2 take both trees (Spec §3). `kit.css` imports become a per-door map.
3. T1 in `src/shelf` also refuses a relative import that lands in `src/polka/`, `src/ui/`, `src/editor/` (R2), so the check tests show it; depcruise `shelf-own-tree` says the same for `pnpm deps`.
4. `kitShelf.ts` is a module door with an empty list: any line in it is "not a door line" until KH4 fills the list. T6 allow lists: shelf door `shelf/site/`, `shelf/PreviewBook/preview.`, `core/arrival.`, `book/SpreadPaper/paperTone.`; `kitShelf.ts` the same plus `frame/Preview/`.

## Touch-set & Test Plan

- Files:

| Path                                  | Why                                            |
| ------------------------------------- | ---------------------------------------------- |
| `src/shelf/kit.ts`                    | the door (6 lines)                             |
| `src/shelf/kit.css`                   | tokens import                                  |
| `src/shelf/kit.test.ts`               | each line resolves, exact re-exports           |
| `src/polka/kitShelf.ts`               | empty door                                     |
| `scripts/check-polka-tree.mjs`        | second tree, two doors (gate, stricter)        |
| `scripts/check-polka-tree.test.mjs`   | new tree/door cases                            |
| `.dependency-cruiser.cjs`             | door rules + `shelf-own-tree` (gate, stricter) |
| `knip.json`                           | two door entries (gate: entries only)          |
| `src/polka/README.md`                 | one line                                       |
| `docs/roadmap/P5/polka-shelf-door.md` | item                                           |

- Reuse: KS0's door shape (`kitSettings.ts`, its test), `kitLine`, `checkClosedDoor`, `importClosure`.
- Tests: unit only (check tests: shelf import of polka/ui/editor refused, shelf class prefixes, door lines, T6 demo/scenarios refusal, allow lists, kitShelf line refused); no e2e change (kit shelf e2e unedited).
