## Decisions

1. Door lines = the candidates (KM0's five, KM1's six, KM2's three, KM4's `ChangedPanel`) whose closure passes T6
   and the app's strict tsc, measured with the real checker. In: `CarriedMaster/useMasterCarry`, `EditBand`,
   `MasterMenu`, `NameInPlace`, `changeWord`, `words`. Held back: `ItemMenu` (strict tsc, `keys` under
   `exactOptionalPropertyTypes`); `MasterSurface/MasterBar` (`frame/SpreadBar/`, `frame/Table/` via `ZoomItem`);
   `types`, `MasterTagButton`, `TagMenu`, `CarriedMaster`, `MasterPaper`, `MastersRow`, `ChangedPanel`
   (`design/types` and other `design/` parts `kitDesign.ts` does not name). No kit edit.
2. Spec's `book/Carried` and `frame/ZoomItem` are folders (no such single module exists); `frame/SizeButton/sizePopover`
   and `book/types` are modules; the `design/` modules are `DESIGN_MODULES` itself, so a new Design line widens both.
3. The new check block sits after `DESIGN_ALLOW_RE`; other blocks get only their one map entry (lanes #1234, #1239).

## Touch-set & Test Plan

| File                                    | Why                                                                                |
| --------------------------------------- | ---------------------------------------------------------------------------------- |
| `src/polka/kitMasters.ts`               | the door                                                                           |
| `src/polka/kitMasters.test.ts`          | each line resolves; exact re-exports                                               |
| `scripts/check-polka-tree.mjs`          | gate: T1 `MASTERS_MODULES`, T6 allow list (stricter: a new door, nothing loosened) |
| `scripts/check-polka-tree.test.mjs`     | T1 order / foreign line; T6 demo/scenarios; allow list ok/bad                      |
| `.dependency-cruiser.cjs`               | gate: door passes `kit-through-the-door`; new `door-takes-components` (stricter)   |
| `knip.json`                             | gate: the door as an entry (nothing imports it yet)                                |
| `src/polka/README.md`                   | one line                                                                           |
| `docs/roadmap/P5/polka-masters-door.md` | item scope from the brief                                                          |

e2e: none (no UI, nothing mounts the door).
