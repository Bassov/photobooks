# polka-kit-shelf-site-strict

Tag: prep
Milestone: P5
Title: The kit's site modules pass the app's strict tsc (KH8a)
Status: done

Why: polka-site-mount (P46c) stopped before any edit: opening `reading` and `shelf` in the shelf door `src/shelf/kit.ts` gave 308 errors of the app's strict tsc (`noUncheckedIndexedAccess`, `strictNullChecks`, `exactOptionalPropertyTypes`) in `uikit/src/shelf/site/*.ts`. This item fixes the types; KH8b opens the door lines. Kind `[prep]`: no behaviour and no pixel change.

## Scope

- [x] `uikit/src/shelf/site/{book3d,engine,row,zoom,map,reader,reading,shelf}.ts` (and the `uikit/src/shelf/site/*.ts` their closure pulls in) type-check under the app's `tsconfig.app.json`, not only `uikit:typecheck`. Real guards or narrowed types: no `!` non-null assertions, no `any`, no `@ts-expect-error`.
- [x] Measure: temporary `export * from '../../uikit/src/shelf/site/<module>'` lines for all eight in `src/shelf/kit.ts`, `pnpm typecheck` error count in `uikit/src/shelf/site/**` goes 308 → 0; `src/shelf/kit.ts` is reverted before commit (its door lines are KH8b's).
- **Out of scope:** `uikit/src/book/SpreadPaper/paperTone.ts` importing `cover/demo/tone` (#1208 / KH8b); every file outside `uikit/src/shelf/site/**` (lanes: #1201, #1206, #1208, #1209, #1211, #1212).
- **Browser check:** none (type-only); kit shelf e2e specs pass unedited.

## Done when

- With the eight temporary door lines `pnpm typecheck` shows 0 errors (before/after in the PR body).
- Without them `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- The kit shelf e2e specs (`kit-next-shelf` and the `ps-` classes of the touched files) pass unedited; `pnpm uikit:build` and the `uikit` qa check green.

## Perf

- No runtime change; no budget moves.

## Done

- 2026-12-15: app tsc with the eight door lines 308 → 0 (engine 137, shelf 67, reader 46, book3d 34, map 9, zoom 8, row 5, reading 2); kit shelf/site e2e 153/153 unedited. KH8b opens the door lines.
