# polka-masters-door-panels

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-masters-door-panels
Status: done

## Scope

`[prep]` KM3 door lines of `rd-prod-w4` (spec §3 KM0 and KM3 rows, T6 allow list, door rule; lane `kit-masters`). No
pixel changes, no `uikit/**` edit, no kit e2e edited. Only the `MASTERS_*` block of `scripts/check-polka-tree.mjs` and
the end of the masters cases in its test. Off limits: `uikit/src/**`, `src/polka/kit*.ts` but `kitMasters.ts` (+ test),
`src/polka/{editor,plan,finish,cover,settings,making}/**`, `src/shelf/**`, `src/editor/**`, `src/core/**`, `e2e/**`,
`vite.config.ts`.

- [x] `src/polka/kitMasters.ts` + `kitMasters.test.ts`: a door line, in `MASTERS_MODULES` order, for each of KM3's
      parts (`masters/MasterInspector/MasterInspector`, `masters/MasterInspector/MasterTextPanel`,
      `masters/MasterSurface/insets`) whose closure passes T6 and the app's strict tsc.
- [x] `scripts/check-polka-tree.mjs`: the same modules in `MASTERS_MODULES`; `MASTERS_ALLOW_*` widened only as the
      Spec's T6 list allows; each `MASTERS_HELD_BACK` entry re-checked on today's main (passes → door line; still
      fails → reason updated). A part that fails stays out and is named in `MASTERS_HELD_BACK` and the PR body with the
      module that blocks it. `check-polka-tree.test.mjs`: new cases only.
- **Browser check:** none (no UI; nothing imports the door's new lines).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` and the changed unit
  tests green; the three KM3 parts are in the door or listed with the T6 module that blocks them; kit e2e unedited; no
  pixel change.

## Done

- 2026-12-16: no door line added. KM3's `MasterInspector`, `MasterTextPanel` (T6: `design/Inspector/`, `design/types`)
  and `MasterSurface/insets` (T6: `design/types`, `design/turn`) join `MASTERS_HELD_BACK`; every held-back T6 reason is
  rewritten with the full closure outside the allow list (`MasterPaper`'s reaches `design/demo/`); `ItemMenu` still fails
  the app's strict tsc. `kitDesign.ts` names none of `design/types`, `design/turn`, `design/Inspector/{Inspector,grid}`,
  so `MASTERS_ALLOW_*` stays as is. A test pins that each reason names the module the tree reaches first.
