## Implementation

- [x] 1. `demo/masterOps.ts`: book state of masters (list, default), `makeDefault`, `deleteMaster`, `deletedSentence` (MR07 test, 7acf88b7)
- [x] 2. `MasterMenu` with "…", the tick, the off `Delete` and its tooltip (MR03, MR04 tests)
- [x] 3. `MastersRow` controlled (default, new, menu callbacks, right click); `TagDemo` shares the state, toast with `Undo`, status line 2.5 s (MR06, MR07 tests)
- [x] 4. Scenarios MR03, MR04, MR06, MR07 in `masters/scenarios/masters-row/02-menu.ts`
- [x] 5. `e2e/kit-next-masters-row-menu.spec.ts` (4 tests green; every `kit-next-masters-*` green, 18)

## Manual test scenarios

1. `#/full/masters-row?scenario=Master%20menu`: B's menu under its "…", no tick; A's menu ticks `Default for new spreads`.
2. `The default master: Delete off`: `Delete` grey, tooltip to the right; clicking it does nothing.
3. `Default moved to B`: tick on B, the line leaves after 2.5 s.
4. `Master deleted, with Undo`: toast, `Undo` brings B and pages 1–2's tag back.
