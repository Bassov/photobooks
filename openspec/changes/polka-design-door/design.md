## Decisions

1. Copy the Settings / Shelf door pattern of `scripts/check-polka-tree.mjs`: `KIT_DESIGN_TS`, `DESIGN_MODULES` (in `MODULE_DOORS`, T1 order), `DESIGN_ALLOW_RE` (in `CLOSED_ALLOW`, T6). Folders end in `/`, modules in `.`: `ui/`, `core/`, `design/`, `book/PhotoInFrame/`, `book/PhotoExtent/`, `frame/Table/`; `book/types.`, `book/place.`, `book/SpreadPaper/Slot.`, `book/SpreadPaper/PaperBox.`. The `demo/`, `scenarios/` deny stays global.
2. The whole Spec allow list lands now, though today's three lines reach only `ui/` and `design/`: KD1–KD5 add lines, not check-file edits (this lane holds the check files only for KD0).
3. depcruise narrows the door to `^uikit/src/design/` (Spec KD0 row); T6 guards the deeper closure.

## Touch-set & Test Plan

- Files:

| Path                                | Why                                                                                     |
| ----------------------------------- | --------------------------------------------------------------------------------------- |
| `src/polka/kitDesign.ts`            | the door (3 lines)                                                                      |
| `src/polka/kitDesign.test.ts`       | each line resolves; exact re-exports                                                    |
| `scripts/check-polka-tree.mjs`      | T1 + T6 for the door (gate config, stricter: one more closed door)                      |
| `scripts/check-polka-tree.test.mjs` | T6 demo refusal, allow list                                                             |
| `.dependency-cruiser.cjs`           | gate config: door passes `kit-through-the-door`; own `door-takes-components` (stricter) |
| `knip.json`                         | gate config: door as entry until the editor imports it                                  |
| `src/polka/README.md`               | one line                                                                                |

- Reuse: `doorOf`, `closedStandIns`, `goodDoors`, `checkClosedDoor` test helpers.
- Tests: unit only; no e2e (no UI).
