# polka-cover-photo-ops

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-cover-photo-ops
Status: done

## Scope

`[prep]` P34c of `rd-prod-w5` (spec §4 P34c, §2 R4, §10), with an openspec proposal. Core only, no UI: P34d is
the caller. Touches only `src/core/cover.ts`, `src/core/ops/applyBookOp.ts`, `src/editor/bookHistory.ts` and
their tests; the saved book format does not change and the old tree calls none of the new ops (R4).

- [x] `setCoverCrop { crop }`: sets the front cover photo's crop (zoom / centre clamped, turns mod 4); no photo or
      the same crop → the same book.
- [x] `removeCoverPhoto`: the front panel loses its photo and its crop, keeps its text.
- [x] `setEndpaperCrop { side, crop }`: one side's crop; both sides when `settings.endpapers.same`.
- [x] A quarter turn is the crop's `quarterTurns`, as a frame's (`src/editor/photoRotate.ts` `turnedCrop`), so
      no `rotateCoverPhoto` op: a crop op with `turn: true` is a turn.
- [x] History: one gesture (an optional `gesture` id, press to release) is one step; words `Crop photo`,
      `Rotate photo`, `Remove photo`.
- **Browser check:** none (no UI; P34d drives the ops).

## Done when

- Unit: crop set and replaced; remove clears the photo and its crop; endpaper crop side-specific (and mirrored
  when same); turns in quarter steps (four turns → none); one gesture = one history step with the right word;
  undo / redo restores.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; existing cover / history tests green (the op-type table of
  `bookHistoryOps.test.ts` gains the three rows it needs to compile).
