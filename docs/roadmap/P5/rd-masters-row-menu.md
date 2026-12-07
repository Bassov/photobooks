# rd-masters-row-menu

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-row-menu
Status: done

## Scope

Redesign program stage `rd-masters`, item M3 (Owner 2026-12-05; after M2 #870, M1 #864, M6 #890): a master's menu in the Masters row, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-masters` 4.1 (`09b`, `47`) and the Designer spec `rd-masters` (§3 `MasterCell` "…", `MasterMenu`, §4.1 Default, Delete with Undo, the off row, §5 MR03, MR04, MR06, MR07, §6 M3, §7 M3). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). F8 `Menu` `Tooltip`, F6 `Toast`, R7 `StatusLine` are used read only. Rename, keys (roving focus, Del, Shift F10) are M4.

- [x] A master's "…" (24 × 22, radius 6, at the label's right end; `--tint-on` while its menu is open; not a Tab stop) opens `MasterMenu` on a click; a right click on the cell opens it too
- [x] `MasterMenu` (F8 `Menu`): 216 × 107, 6 px under "…", right edges together; rows `Rename`, `Default for new spreads` (13 px tick on the default master), a rule, `Delete`
- [x] On the default master `Delete` is off (`--ink-3`, `aria-disabled`, does nothing); under the pointer after 300 ms the plain tooltip `Make another master the default first` (234 × 28) stands 6 px right of the menu, centred on the row; the sentence is also the row's description
- [x] `Default for new spreads` on another master moves the tick there and the status line says `New spreads take master B now` for 2.5 s; spreads keep their master; on the default it does nothing
- [x] `Delete` asks nothing: its spreads take the default master (their changed items stay their own), the toast says `Master B deleted. Pages 1–2 use master A now` / `Master B deleted. Its 4 spreads use master A now` / `Master C deleted` with `Undo`, which brings back the master in its place and its spreads' tags; the letters after it do not change (`demo/masterOps.ts`)
- [x] Scenarios MR03, MR04, MR06, MR07 (`masters/scenarios/masters-row/02-menu.ts`); the row and the tags share one book state
- [x] `e2e/kit-next-masters-row-menu.spec.ts`
- **Browser check:** `/uikit/next/#/full/masters-row?scenario=Master%20menu` at 1440 × 900: master B lifted, its menu 216 × 107 at 540, 268 reads `Rename`, `Default for new spreads`, a rule, `Delete`; `Default for new spreads` moves the tick to B and says `New spreads take master B now`; `Delete` on B shows the toast with `Undo`, which brings B back
- **Done when:** `e2e/kit-next-masters-row-menu.spec.ts` green at 1440 × 900 (±0.5 px, colours exact): MR03 menu 216 × 107 at 540, 268, three rows and a rule, the tick on A only; MR04 `Delete` `--ink-3`, inert, tooltip 234 × 28, 6 px right of the menu, centred on the row (its pixels painted); MR06 the tick moves, the line `New spreads take master B now` leaves after 2.5 s; MR07 the three sentences by count, `Undo` restores the master and the tags, the letters after it unchanged; every `kit-next-masters-*` spec green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
