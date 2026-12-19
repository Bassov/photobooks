# fv2-kit-shelf-split

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item fv2-kit-shelf-split
Status: done

## Scope

Factory plan v2, FV2-13 (kit half, part 2). `uikit/src/shelf/site/shelf.ts` is 1810 lines and `mountShelf` holds most of it in one closure. fv2-kit-lint brings uikit under ESLint with the complexity limit from #1294 (`COMPLEXITY_LIMIT` in `scripts/check-complexity.mjs`) and ignores `uikit/src/shelf/**` until this item merges.

- [x] Split `mountShelf` into modules beside `shelf.ts` by responsibility (state, layout/measure per form, render, input: pointer / keys / wheel / map, choosing a book, credits, arrival); `mountShelf` keeps its signature and returned `Shelf` API, callers unchanged
- [x] The other site modules over the limit (`engine.ts`, `reader.ts`, `book3d.ts`) are split the same way, so the whole folder can leave the ignore with no baseline entry
- [x] Pure refactor: no behaviour, DOM, class, CSS or timing change; bugs found are noted in the PR body, not fixed
- [x] Before / after max complexity and the line count of the biggest function, measured with ESLint core `complexity`, in the PR body
- **Done when:** every function in `uikit/src/shelf/site/**` ≤ `COMPLEXITY_LIMIT`; `shelf.ts` ≤ 400 lines; the shelf's unit tests and e2e specs green unchanged; `pnpm typecheck`, `pnpm knip`, `pnpm uikit:build` green.
- **Browser check:** none beyond the unchanged e2e specs (no visible change).
- **Hard nos:** no edits to `eslint.config.js`, `scripts/complexity-*`, `uikit/src/**/DesignSurface/**`, SpreadPaper, uikit Start, `src/**`, `.claude/**`, `quality/**`, e2e specs.
- **Source:** orchestrator brief 2026-12-19 (FV2-13).

## Done

- `mountShelf` split into 14 `shelf*.ts` modules on one `ShelfCtx`; `shelf.ts` 1810 → 211 lines. `engine.ts`, `reader.ts`, `book3d.ts` split in place. ESLint core `complexity` over `uikit/src/shelf/site/*.ts`: 26 functions over 15 (max 65, `engine.ts` `compute`) → 0 (max 15). Built `uikit/dist/assets/style.css` byte-equal to the base build.
