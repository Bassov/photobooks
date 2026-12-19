# design-r113-master-page

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r113-master-page
Status: done

## Scope

Designer parity rd-prod-w4 p2 (Tracker Round 113), fix in prod. **M328:** on a master's page with Rulers on, the top ruler stands at 22, 56 under the 40 px master band (kit `parent-spreads` "Master A": 22, 96), so a guide across cannot be pulled out on a master. **M329:** the table's accessible name on a master's page is `Spread, pages Master A`; the kit says `Master A`. Prod keeps making a master's guide from its ruler (Spec §7).

- [x] On a master's page with Rulers on the top ruler and its corner stand under the band (top ruler box top 96 ±1 at 1440 × 900 and at 1024), the left ruler under the corner; `elementsFromPoint` at the top ruler's middle hits the ruler, not the band.
- [x] A drag from the top ruler on a master makes a guide across.
- [x] The table's aria-label on a master's page is `Master A`; a spread's stays `Spread, pages …`.
- [x] PR body lists every place that places the rulers relative to the table/band and every builder of the table's aria-label, fixed or left out with a reason.
- **Browser check:** e2e at 1440 × 900 and 1024 × 768: open Master A, Rulers on, measure and paint-probe the top ruler, pull a guide across, read the table's name; a spread's name unchanged.

## Done when

M328 and M329 hold in e2e at 1440 × 900 and 1024; M317/M318/M326 numbers unchanged. typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.

## Hard nos

No edits to `uikit/**`, `src/polka/editor/slots/Design.tsx`, `masters/items/**`, `masters/rowActions.ts`, `cover/**`, `tray/**`, `spread/**`, `src/render/**`.
