# polka-masters-door-row

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-masters-door-row
Status: done

## Scope

`[prep]` KM5 of `rd-prod-w4` (spec §3 door rule, T6 allow list for masters, KD's `spreadMm` by prop rule; §6 P31a,
P31b; lane `kit-masters`): open the Masters door to the row and the tag parts so P31a `polka-masters-row` can be briefed.
No pixel changes; kit e2e unedited. In `scripts/check-polka-tree.mjs` only the `DESIGN_MODULES` / `DESIGN_ALLOW_*` lines
and the `MASTERS_*` block; in its test, new cases at the end of the design and masters cases. Off limits:
`src/polka/kit*.ts` but `kitDesign.ts`, `kitMasters.ts` (+ tests), `src/polka/{editor,plan,finish,settings}/**`,
`src/shelf/**`, `src/editor/**`, `src/core/**`, `e2e/**`, `vite.config.ts`.

- [x] `src/polka/kitDesign.ts` (+ test) and `DESIGN_MODULES`: door lines for `design/types`, `design/turn`,
      `design/typing`, `design/GridUnder/GridUnder` and `design/TextFrame/TextFrame` with the modules it reaches.
- [x] `uikit/src/design/TextFrame/TextFrame.tsx` door-ready the KD way: `Frame` from `book/types`, `place` from
      `book/place`, `spreadMm` by prop defaulting to `DEFAULT_SPREAD_MM` (callers unchanged); `book/SpreadPaper/PaperText`
      in the design and masters allow lists (Spec deviation, its closure has no `demo/`, `scenarios/`, `sample/`).
- [x] `src/polka/kitMasters.ts` (+ test) and the `MASTERS_*` block: every `MASTERS_HELD_BACK` entry whose reason no
      longer holds moves to `MASTERS_MODULES` + a door line (at least `masters/types`, `MasterPaper`, `MastersRow`,
      `MasterTagButton`, `TagMenu`, `CarriedMaster`); one still failing keeps its entry with today's blocker.
- **Browser check:** none (no UI; nothing imports the doors' new lines; no pixel change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` and the changed unit
  tests green; `MastersRow`, `MasterPaper`, `masters/types` in the Masters door; the three P31b parts in the door or
  named in the PR body with the module that blocks them; kit e2e unedited and the specs `git grep -l TextFrame e2e/`
  finds still pass; `pnpm uikit:build` green.

## Done

- 2026-12-16: the Design door names `design/types`, `turn`, `typing`, `GridUnder/GridUnder`, `TextFrame/TextFrame`
  and the modules it reaches (`TextFrame/{hidden,caretAt,pickRows,TextMarks}`). The Masters door opens
  `masters/types`, `MasterTagButton`, `TagMenu`, `MasterPaper`, `MastersRow`, `CarriedMaster`, `MasterSurface/insets`.
  Spec deviation: `PaperText`, `book/place` and `SpreadPaper.css` are in the Masters allow list. Conditional spreads
  for app strict tsc in `design/typing.ts`, `MasterPaper.tsx` and `MastersRow.tsx`, beyond the brief's kit lane. Still
  held back: `MasterInspector`, `MasterTextPanel`, `ChangedPanel` (T6: `design/Inspector/`, `book/SpreadPaper/Slot`),
  `MasterBar`, `ItemMenu`.
