# polka-settings-door

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-settings-door
Status: done

## Scope

`[prep]` KS0 of `rd-prod-w7` (spec §1 row 1, §2 R1, §3 door paragraph and KS0 row; lane `kit-settings`). No pixel
changes, no `uikit/**` edit, no kit e2e edited. Off limits: `uikit/**`, every other `src/polka/kit*.ts`,
`src/polka/editor/**`, `src/polka/screens/**`, `src/polka/start/**`, `src/editor/**`, `src/core/**`, `src/fsa/**`.

- [x] A door `src/polka/kitSettings.ts`: one `export * from` line per part of `uikit/src/settings/` that is closed
      already (`CopyBlock`, `CutText`, `FormFoot`, `ReadRows`, `SettingsBar`, `SettingsCard`, `SettingsRows`,
      `SetupRun`), nothing else. Held back of the Spec's twelve: `AddressField`, `SectionList`, `SettingsPage`,
      `SetupSteps`: T6 takes them, but the app's `tsc -b` (`exactOptionalPropertyTypes`,
      `noUncheckedIndexedAccess`) refuses them and `uikit/**` is off limits here; a KS item that edits
      `uikit/src/settings/` fixes their types and adds their lines.
- [x] `scripts/check-polka-tree.mjs`: T1 takes the file as a door (`SETTINGS_MODULES`, in order); T6 "closed door"
      guards it as the fifth closed door: the closure of every line (type imports too) holds no `demo/` or
      `scenarios/` file and stays in `uikit/src/` `ui/`, `core/`, `settings/`, `frame/BackButton/`,
      `finish/CheckList/`, `finish/FailBlock/`, `finish/check.ts`.
- [x] `.dependency-cruiser.cjs`: `kit-through-the-door` lets the door through; `door-takes-components`:
      `kitSettings.ts` → `^uikit/src/settings/` only. `knip.json`: the door as an entry. `src/polka/README.md`: one
      line.
- **Browser check:** none (no UI; nothing imports the door yet).

## Done when

- `check-polka-tree.test.mjs`: T6 fails on an injected `settings/demo/` import behind a `kitSettings.ts` line;
  `kitSettings.test.ts`: each door line resolves and the door re-exports exactly those modules.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; no kit e2e
  edited; no pixel change.

## Done

- 2026-12-14: the door with 8 lines (the Spec's twelve closed parts but `AddressField`, `SectionList`,
  `SettingsPage`, `SetupSteps`, held back: the app's strict `tsc -b` refuses them and `uikit/**` is off limits
  here); T6 allow list for the Settings door; the planted `settings/demo/` import test; depcruise rule, knip
  entry, README line.
