## Decisions

1. `mountShelf`'s closure variables become fields of one `ShelfCtx` object (`shelfCtx.ts`), built by `makeCtx`; every former inner function is a module function taking `c: ShelfCtx` and reading state from it at call time, so timers and listeners see the same live values as before.
2. Modules by responsibility: `shelfBooks` (making / unmaking books, hands), `shelfLabel` (count, hint, wash, label), `shelfLayout` (measure, form, dispatch) with `shelfRow` / `shelfStrip` / `shelfPile` (one form each), `shelfSelect` (choosing, poses, opening), `shelfHits` (buttons, wave), `shelfPointer`, `shelfKeys`, `shelfMap`, `shelfCredits`, `shelfStart` (arrival, resize). Modules import each other's functions (call-time cycles only).
3. `shelf.ts` keeps its runtime exports unchanged (the kit door test pins them) and imports its old dependencies in the old order (`book3d`, `engine`, `page`, `root`, `map`, `row`) so the built stylesheet's order is unchanged.
4. `engine.ts`, `reader.ts`, `book3d.ts`: over-limit functions are split into helpers in place (or beside them), never exported from the original module.

## Touch-set & Test Plan

- Files: `uikit/src/shelf/site/shelf.ts`, `engine.ts`, `reader.ts`, `book3d.ts`; new `uikit/src/shelf/site/shelf*.ts` modules and helper modules beside the split files.
- Reuse: existing `row.ts`, `map.ts`, `page.ts` helpers unchanged.
- Tests: none added or changed (pure refactor); existing `uikit/src/shelf/**/*.test.ts`, `src/shelf/**/*.test.ts` and e2e specs that `git grep -l` finds for `shelf` / `mountShelf` stay green unchanged. Ad hoc ESLint `complexity` ≤ 15 over the folder; `uikit/dist` stylesheet compared with the base build.
