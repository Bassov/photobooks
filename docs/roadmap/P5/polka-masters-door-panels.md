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

- [ ] `src/polka/kitMasters.ts` + `kitMasters.test.ts`: a door line, in `MASTERS_MODULES` order, for each of KM3's
      parts (`masters/MasterInspector/MasterInspector`, `masters/MasterInspector/MasterTextPanel`,
      `masters/MasterSurface/insets`) whose closure passes T6 and the app's strict tsc.
- [ ] `scripts/check-polka-tree.mjs`: the same modules in `MASTERS_MODULES`; `MASTERS_ALLOW_*` widened only as the
      Spec's T6 list allows; each `MASTERS_HELD_BACK` entry re-checked on today's main (passes → door line; still
      fails → reason updated). A part that fails stays out and is named in `MASTERS_HELD_BACK` and the PR body with the
      module that blocks it. `check-polka-tree.test.mjs`: new cases only.
- **Browser check:** none (no UI; nothing imports the door's new lines).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` and the changed unit
  tests green; the three KM3 parts are in the door or listed with the T6 module that blocks them; kit e2e unedited; no
  pixel change.
