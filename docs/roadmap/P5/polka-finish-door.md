# polka-finish-door

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-finish-door
Status: done

## Scope

`[prep]` KF0 of `rd-prod-w6` (spec §1, §2 R1, §3 door paragraph and KF0 row; lane `kit-finish`). No pixel
changes, no `uikit/**` edit, no kit e2e edited. Off limits: `uikit/**`, `src/polka/kitFrame.ts`,
`src/polka/kitBook.ts`, `src/polka/kitStart.ts`, `src/polka/kitSample.ts`, `src/polka/start/**`,
`src/polka/editor/**`, `src/editor/**`, `src/core/**`.

- [x] A door `src/polka/kitFinish.ts`: one `export * from` line per closed part of `uikit/src/finish/`
      (`CopyLine`, `FailBlock`, `FinishSheet`, `OutcomeCard`, `ResultFoot`) and `FinishSheet/grow`, nothing else.
- [x] `scripts/check-polka-tree.mjs`: T1 takes the file as a door (`FINISH_MODULES`, in order); T6 "closed door"
      guards it as the third closed door: the closure of every line (type imports too) holds no `demo/` or
      `scenarios/` file and stays in `uikit/src/` `ui/`, `core/`, `finish/`, `frame/FinishButton/`,
      `settings/CutText/` (an allow list per door; the frame and book doors keep theirs).
- [x] `.dependency-cruiser.cjs`: `kit-through-the-door` lets the door through; `door-takes-components`:
      `kitFinish.ts` → `^uikit/src/finish/` only. `knip.json`: the door as an entry. `src/polka/README.md`: one line.
- **Browser check:** none (no UI; nothing imports the door yet).

## Done when

- `check-polka-tree.test.mjs`: T6 fails on an injected `finish/demo/` type import behind a `kitFinish.ts` line;
  `kitFinish.test.ts`: each door line resolves and the door re-exports exactly those modules.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; no kit e2e
  edited; no pixel change.

## Done

- 2026-12-14: the door with 6 lines (5 closed parts + `FinishSheet/grow`); T6 allow list per closed door; the
  planted `finish/demo/` type-import test; depcruise rule, knip entry, README line. All six lines pass the
  product's `exactOptionalPropertyTypes` (`pnpm typecheck` green), none held back.
