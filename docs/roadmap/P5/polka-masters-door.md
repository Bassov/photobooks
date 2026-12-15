# polka-masters-door

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-masters-door
Status: done

## Scope

`[prep]` KM0 of `rd-prod-w4` (spec §3 door paragraph, T6 allow list and KM0 row; lane `kit-masters`, KM0 → KM4). No
pixel changes, no `uikit/**` edit, no kit e2e edited. Off limits: `uikit/src/**`, `src/polka/kit*.ts` but the new door,
`src/shelf/**`, `src/polka/{editor,plan,finish,cover,settings}/**`, `src/editor/**`, `src/core/**`, `vite.config.ts`.

- [x] `src/polka/kitMasters.ts`: the Masters door, one `export * from` line per closed module of `uikit/src/masters/`
      whose closure passes T6 and the app's strict tsc (KM0's own parts and those of the merged KM1, KM2, KM4), in
      path order; `kitMasters.test.ts`: each line resolves and the door re-exports exactly those modules. Not
      `MasterInspector`, `MasterTextPanel`, `MasterSurface/insets` (KM3 is live on them).
- [x] `scripts/check-polka-tree.mjs`: `KIT_MASTERS_TS` + `MASTERS_MODULES` (T1 module door, in order) as a new block
      after the Design allow list; T6 closed door: closure in `uikit/src/` `ui/`, `core/`, `masters/`, `book/types`,
      `book/Carried/`, `frame/ZoomItem/`, `frame/SizeButton/sizePopover` and the `design/` modules `kitDesign.ts`
      names; never `demo/`, `scenarios/`. Held-back parts named beside `MASTERS_MODULES` and in the PR body.
- [x] `.dependency-cruiser.cjs`: `kit-through-the-door` lets `kitMasters.ts` through; one `door-takes-components` rule
      (`kitMasters.ts` → `^uikit/src/masters/` only). `knip.json`: the door as an entry. `src/polka/README.md`: one
      line.
- **Browser check:** none (no UI; nothing imports the door yet).

## Done when

- `check-polka-tree.test.mjs`: a `kitMasters.ts` line out of order, not its own, or reaching `masters/demo/` or
  `scenarios/` is refused; the allow list passes its folders and modules and refuses the rest.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; kit e2e
  unedited; no pixel change.

## Done

- 2026-12-15: the Masters door with 6 lines (`CarriedMaster/useMasterCarry`, `EditBand`, `MasterMenu`, `NameInPlace`,
  `changeWord`, `words`); check-polka-tree `MASTERS_MODULES` (T1) and the Spec's T6 allow list; depcruise door rule;
  knip entry; README line. Held back: `ItemMenu` (app strict tsc); `MasterBar`, `types`, `MasterTagButton`,
  `TagMenu`, `CarriedMaster`, `MasterPaper`, `MastersRow`, `ChangedPanel` (T6).
