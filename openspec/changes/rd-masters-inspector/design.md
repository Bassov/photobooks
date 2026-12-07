## Decisions

1. A master carries its grid, `Same on all sides` and page-number switch (optional fields; a new master takes A's). The demo's `MastersBook` holds them: row, surface and spreads read one state.
2. `GridSection` always shows `From master` / `Custom`; `MasterInspector` composes its parts without them (336.2).
3. Flatplan cells draw no grid and `book/**` is off limits: a click on the paper of pages 7–8 or 11–12 in the demo's whole book opens `TakingSurface` (rd-design `DesignSurface`, the master's grid unless Custom, numbers by the switch).
4. Name: Enter or leaving keeps the trimmed name; Esc or empty restores without leaving the master.
5. Tokens: none new (`--ink-2`, `--font-mono` for the note). Skill `ui-review` before push.

## Touch-set & Test Plan

| File                                                              | Why                                            |
| ----------------------------------------------------------------- | ---------------------------------------------- |
| `uikit/next/src/masters/MasterInspector/MasterInspector.tsx`      | the panel                                      |
| `uikit/next/src/masters/MasterInspector/MasterInspector.css`      | the note                                       |
| `uikit/next/src/masters/MasterSurface/MasterSurface.tsx`          | inspector slot, live grid, chips by the switch |
| `uikit/next/src/masters/MasterSurface/MasterSurface.css`          | the whole book's holder                        |
| `uikit/next/src/masters/MasterSurface/TakingSurface.tsx`          | a taking spread in Design                      |
| `uikit/next/src/masters/MasterPaper/MasterPaper.tsx`              | the row picture from the master                |
| `uikit/next/src/masters/MastersRow/MastersRow.tsx`                | passes the master                              |
| `uikit/next/src/masters/demo/masters.ts`                          | grid data and ops                              |
| `uikit/next/src/masters/demo/EditDemo.tsx`                        | state, panel, taking spread                    |
| `uikit/next/src/masters/scenarios/parent-spreads/01-edit.ts`      | comment                                        |
| `uikit/next/src/masters/scenarios/parent-spreads/02-inspector.ts` | ME09                                           |
| `e2e/kit-next-masters-inspector.spec.ts`                          | M9 checks                                      |

- Reuse: rd-design `Inspector`, `GridUnder`, `DesignSurface`; kit `Section`, `NumberField`, `Switch`, `TextField`.
- e2e: the new spec (heights, B's numbers, ME09, paint of Columns and chips, Name).
