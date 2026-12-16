## Decisions

1. `TextFrame` drops its `demo/` imports: `Frame` from `book/types`, `place` from `book/place`, `spreadMm?: SpreadMm`
   defaulting to `DEFAULT_SPREAD_MM` (= the demo's `SPREAD_MM`, 560 × 210) into `titleLines(hMm, spreadMm)`. Callers
   unchanged: no pixel change.
2. Masters T6 allows the `design/` modules `kitDesign.ts` names, so `TextFrame/{hidden,caretAt,pickRows,TextMarks}`
   (its closure) get Design door lines too, not a folder allow.
3. Spec deviation: `book/SpreadPaper/PaperText`, `book/place`, `SpreadPaper.css` join the Masters allow list;
   `PaperText` joins `DESIGN_ALLOW_MODULES`. No `demo/`, `scenarios/`, `sample/` in their closure.
4. App strict tsc fails on the opened closure (`exactOptionalPropertyTypes`) in `TextFrame.tsx`, `design/typing.ts`,
   `MasterPaper.tsx`, `MastersRow.tsx` → conditional spreads, same runtime props. The last three are beyond the
   brief's "Kit edits only in `uikit/src/design/TextFrame/**`".
5. Opened: `masters/types`, `MasterTagButton`, `TagMenu`, `MasterPaper`, `MastersRow`, `CarriedMaster`,
   `MasterSurface/insets`; the rest stay held back, reasons narrowed.

## Touch-set & Test Plan

| File                                            | Why                                       |
| ----------------------------------------------- | ----------------------------------------- |
| `uikit/src/design/TextFrame/TextFrame.tsx`      | door-ready, strict tsc                    |
| `uikit/src/design/TextFrame/TextFrame.test.ts`  | `titleLines` by `spreadMm`                |
| `uikit/src/design/typing.ts`                    | strict tsc                                |
| `uikit/src/masters/MasterPaper/MasterPaper.tsx` | strict tsc                                |
| `uikit/src/masters/MastersRow/MastersRow.tsx`   | strict tsc                                |
| `src/polka/kitDesign.ts`                        | door lines                                |
| `src/polka/kitDesign.test.ts`                   | glob group                                |
| `src/polka/kitMasters.ts`                       | door lines                                |
| `src/polka/kitMasters.test.ts`                  | globs, type-only `Master`                 |
| `scripts/check-polka-tree.mjs`                  | gate lists widen per decisions 2–3        |
| `scripts/check-polka-tree.test.mjs`             | new cases; two old held-back pins updated |

e2e: none new; `kit-next-masters-r81-kept`, `kit-next-design-text`, changed e2e unedited.
