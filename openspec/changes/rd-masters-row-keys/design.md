## Decisions

1. `NameInPlace` is new in `masters/`, copying rd-start's `TitleField` pattern (select all, Enter / Esc / blur, trimmed; empty or unchanged = null). `TitleField` is not reused: absolutely placed, 26 tall, named `Book title`; `start/**` is read only.
2. Roving focus lives in `MastersRow` (one current key: a letter or `new`); ↑ ↓ by geometry (nearest left edge on the next line). The cell is `role="button"` around "…" (not a Tab stop), as the Spec names it.
3. Del on the default calls `onDeleteOff`; the demo says the sentence through the status line path of M3.
4. The name's tooltip (F8 `Tooltip` on `triggerRef`, as `MasterMenu`) stands only while the name is cut (D10.11).
5. `renameMaster` joins `demo/masterOps.ts`; `tagDemo` takes `masters`, `rename`, `focus`.

Tokens (kit `styles/tokens.css`, read only): `--ink` (ring, inset), `--surface`, `--r-in`, `--ink-3`.

## Touch-set & Test Plan

| Path                                                      | Why                                 |
| --------------------------------------------------------- | ----------------------------------- |
| `uikit/next/src/masters/NameInPlace/NameInPlace.tsx`      | new field                           |
| `uikit/next/src/masters/NameInPlace/NameInPlace.css`      | its look                            |
| `uikit/next/src/masters/MastersRow/MastersRow.tsx`        | roving focus, keys, rename, tooltip |
| `uikit/next/src/masters/MastersRow/MastersRow.css`        | ring, cut name                      |
| `uikit/next/src/masters/MasterMenu/MasterMenu.tsx`        | Rename wiring if needed             |
| `uikit/next/src/masters/demo/masterOps.ts`                | `renameMaster`                      |
| `uikit/next/src/masters/demo/TagDemo.tsx`                 | wiring, scenario options            |
| `uikit/next/src/masters/scenarios/masters-row/03-keys.ts` | MR05, MR10, MR11                    |
| `e2e/kit-next-masters-row-keys.spec.ts`                   | every M4 check line                 |

Tests: e2e only (kit demo), 1440 × 900, ±0.5 px. Happy: MR11 layout and tooltip; interact: MR10 keys, MR05 Enter / Esc / empty; paint: the field's inset pixels (`pixelsAt`). Existing `kit-next-masters-*` rerun.
