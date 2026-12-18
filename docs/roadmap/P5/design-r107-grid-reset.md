# design-r107-grid-reset

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r107-grid-reset
Status: done

## Scope

- [x] **M318** (Designer parity rd-prod-w4 p1): Design, Spread panel, Grid section. Kit `master-items` "Reset to master, with Undo" (pages 7–8, grid Custom with inside 21) shows `Same on all sides` and the grid's `Reset to master` between `Outside` and `Background`. The kit's `GridSection` shows both only for a Custom grid with a master (`Same on all sides` also with no master). The product draws the same kit part under the same conditions. The parity probe compared it with the sample's pages 2–3, which read `From master`. Proved in e2e at the kit's conditions: rows present, their order and rects against the kit's still, and a Custom grid reset with one Undo step. The kit's grid reset has no toast (the master-items toast belongs to the Master section's `Reset to master`, already in prod).
- [x] `Same on all sides` in the Spread panel reads from the four margins unless switched off, through one helper shared with the master's panel (`sameShown`, moved to `design/grid/gridValues.ts`). Today a state frozen at mount does this. Choosing a source drops the hold, as the kit's `customOf` takes the master's switch.
- **Callers of the grid panel:** `design/panel/slots/Spread.tsx` → `SpreadPanel`; `masters/edit/MasterEditHost.tsx` → `MasterPanel`.
- **Done when:** M318 holds in e2e (`e2e/polka-design-grid.spec.ts`); typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.
- **Browser check:** e2e `polka-design-grid` "M318 master-items Reset to master, with Undo".

## Done

- The product's Spread panel already drew the kit's `GridSection` under the kit's conditions. The probe's prod spread read `From master`, while the kit's pages 7–8 are Custom. The new e2e sets a Custom inside 21 under master A and checks four things against the kit's `master-items` still: the words `Outside`, `Same on all sides`, `Reset to master`, `Background` in order; the Grid section's rects within 0.5 px; each row painted (`elementFromPoint`); `Reset to master`, then one Ctrl+Z gives Custom inside 21 back. `SpreadPanel` reads `Same on all sides` through `sameShown`, now one helper in `design/grid/gridValues.ts` shared with `MasterPanel`. Stryker diff: 100 % on `SpreadPanel.tsx` and `gridValues.ts`.
