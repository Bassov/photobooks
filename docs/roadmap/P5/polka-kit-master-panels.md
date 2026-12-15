# polka-kit-master-panels

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-master-panels
Status: done

## Scope

`[prep]` KM3 of `rd-prod-w4` (spec §3 KM3 row and the Done line under the table; lanes table; lane `kit-masters`).
Merged before it: KM4 (#1231), KM2 (#1228), KM1 (#1219), KD5 (#1223, `design/Inspector/grid.ts`), KD6 (#1224). KM0
(`src/polka/kitMasters.ts`) is not on main, so the Spec's KM3 door lines are KM0's. No pixel or text change: every
kit page and scenario paints and reads as today; no baseline renewed. Off limits:
`uikit/src/masters/{MasterPaper,MastersRow,CarriedMaster,ChangedPanel}/**`,
`uikit/src/design/{MasterItem,Inspector/MasterSection,Inspector/master}*`,
`uikit/src/{book,shelf,frame,settings,finish,cover}/**`, every `src/**` file, `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `uikit/scripts/qa.mjs`, `e2e/**`. D8: no interface-size checks; D9: no
Cyrillic gaps raised.

- [x] `masters/MasterInspector/MasterInspector.tsx`: grid values, `same`, `numbers`, `used` by props; `clampGrid`,
      `GridKey`, `gridValue` from `design/Inspector/grid`; `Master` from `masters/types`; the link's `off?: boolean`
      (drawn off when true); no `demo/` import. The kit's `masters/demo/EditDemo.tsx` passes the values.
- [x] `masters/MasterInspector/MasterTextPanel.tsx`: types and helpers from `design/types`, `design/typing`,
      `design/Inspector/{values,styles,order}`; the book's own styles by prop `own` (the kit's `MasterSurface`
      passes `SAMPLE_OWN`), `spreadMm?` for the Frame numbers; no `demo/` import.
- [x] `design/demo/order.ts` → `design/Inspector/order.ts` (pure, `design/types`); the demo file re-exports it and
      keeps the sample's `startStack`.
- [x] New `masters/MasterSurface/insets.ts`: `MASTER_INSETS`, `MASTER_RULER_INSETS` moved from `MasterSurface.tsx`
      (which imports them; `TakingSurface.tsx` never did).
- [x] Unit tests: MasterInspector by props (values, `same`, `numbers`, `used`, link `off`), `order.ts` at its new
      path, `insets.ts`.
- **Browser check:** none beyond the kit masters / design e2e below (no pixel or text change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- The unit tests above.
- `git grep -n "demo/" uikit/src/masters/MasterInspector uikit/src/masters/MasterSurface/insets.ts uikit/src/design/Inspector/order.ts`
  finds nothing.
- Kit masters e2e that `git grep -l` in `e2e/` finds for the changed parts pass unedited.
- `pnpm uikit:build` green; PR body lists each Spec KM3 line and how it is met.

## Done note

2026-12-15: MasterInspector by props (`grid`, `same`, `numbers`, `used`, `off`); MasterTextPanel off `demo/`
(`own`, `spreadMm?` props); `design/Inspector/order.ts` (demo file re-exports, keeps `startStack`);
`MasterSurface/insets.ts`. Unit tests: `MasterInspector.test.ts`, `order.test.ts`, `insets.test.ts`. Kit masters
e2e (7 specs, 30 tests) pass unedited. KM0 owns the `kitMasters.ts` door lines.
