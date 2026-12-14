# polka-frame-style-name

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-frame-style-name
Status: done

## Scope

- [x] Core only, no UI (rd-prod-w3 §5 P25a): a person's frame style may hold `name` (`src/core/schema.ts`); the `newFrameStyle` op takes `name?` (trimmed, at most 60 letters, blank = none; the source style's name is never copied); `frameStyleName(id, style?)` gives the name, else the preset name, else today's `Style <n>`.
- [x] Old books open unchanged: `name` is an optional field, no schema version step (no prod users, Owner 2026-11-02).
- [x] Callers of `frameStyleName` / `newFrameStyle` in `src/editor/` stay unchanged (no UI yet sets a name, so the shown words are today's).
- **Browser check:** N/A (core only; no UI sets a name yet).

## Done when

- S1 `newFrameStyle({name: "  Warm  "})` keeps `Warm`; 61+ letters cut to 60; empty/blank → no name; `frameStyleName` gives the name, else `Style <n>` (`src/core/ops/frameLook.test.ts`).
- S2 a book saved without `name` loads and resolves as on main; undo/redo of the op restores the name (`src/editor/bookHistoryFrameStyle.test.ts`).
- S3 existing frameLook / applyBookOp / schema tests unedited and green; `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; `stryker:diff` on the changed core files.
