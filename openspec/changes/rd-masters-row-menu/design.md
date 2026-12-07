## Decisions

1. `MasterMenu` (new) owns the cell's "…" trigger, built as `TagMenu`: F8 `MenuTrigger` + `FloatingPopover` (bottom end) + `Menu standing`. "…" is a plain button, not a Tab stop, `--tint-on` while open; F8's rows, tick, rule and `--ink-3` off colour are reused unchanged.
2. The off `Delete` is `isDisabled` (React Aria: `aria-disabled`, out of the arrow order, inert) with a hidden `slot="description"` sentence. Its tooltip is F8 `Tooltip` with `triggerRef` = the row, `placement="end"`, 300 ms after the pointer enters.
3. `demo/masterOps.ts`: pure `makeDefault`, `deleteMaster` (spreads → default, changed → own), `deletedSentence`.
4. `MastersRow` becomes controlled; `TagDemo` holds one book state (masters, default, tags) for tags, counts and Undo. The status line is R7 `StatusLine` (`pk-fp-status`) portalled beside the Flatplan's section, 2.5 s.

## Touch-set & Test Plan

| Path                                                      | Why                         |
| --------------------------------------------------------- | --------------------------- |
| `uikit/next/src/masters/MasterMenu/MasterMenu.tsx`        | new                         |
| `uikit/next/src/masters/MasterMenu/MasterMenu.css`        | new                         |
| `uikit/next/src/masters/MastersRow/MastersRow.tsx`        | controlled, "…"             |
| `uikit/next/src/masters/demo/masterOps.ts`                | ops                         |
| `uikit/next/src/masters/demo/TagDemo.tsx`                 | shared state                |
| `uikit/next/src/masters/demo/state.ts`                    | `rowOf` moves to `TagDemo`  |
| `uikit/next/src/masters/scenarios/masters-row/01-row.ts`  | MR01, MR02 on the live demo |
| `uikit/next/src/masters/scenarios/masters-row/02-menu.ts` | scenarios                   |
| `e2e/kit-next-masters-row-menu.spec.ts`                   | checks                      |

- Reuse: F8 `Menu`/`Tooltip`, F6 `ToastQueue`, R7 `StatusLine`, `MASTERS`, `usedOn`.
- Tests: e2e only (no unit lane in uikit/next): geometry ±0.5, tooltip pixels, tick, 2.5 s line, three sentences, Undo; existing `kit-next-masters-*` green.
