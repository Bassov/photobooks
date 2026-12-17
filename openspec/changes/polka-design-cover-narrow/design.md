## Decisions

1. No new screen: `EditorScreen` shows Design only on a spread, so on the Cover or an endpaper the frame is Arrange's (no inspector, no tools, the full tray, wave 5's bar) while the switch reads `useMode()` = Design. The e2e locks this against the kit (N1).
2. `design/cover/coverInDesign.ts` holds `useDesignPager(spreadId)`: the Design bar's arrows run P36b's `walk(±1)`, its ends `useEnds({ kind: 'spread' })`; Previous on the first spread opens the front endpaper (or the Cover), Next on the last the back endpaper; the mode stays Design, so the spread opens with its panel (N2).
3. The one line lands in `DesignBar.tsx`, not `DesignHost.tsx`: the host only passes `spreadId` to the bar. Bars passed through `bar` (masters) are untouched.
4. `I` (N3): `PanelHost` registers it only while the Inspector slot exists, not on the Cover; the panel's `shown` stays, so the spread shows the panel. No code.
5. No new UI, tokens or primitives: the kit `SpreadBar` is reused; `ui-review` is covered by the kit-parity e2e.

## Touch-set & Test Plan

- Files: `src/polka/editor/design/cover/coverInDesign.ts` (new) + `coverInDesign.test.ts`; `src/polka/editor/design/DesignBar.tsx`; `src/polka/editor/slots/Design.test.tsx`; `e2e/polka-design-cover.spec.ts` (new); roadmap bookkeeping `docs/roadmap/P5/polka-design-cover-narrow.md`, `docs/roadmap.md`.
- Reuse: `walk`, `useEnds` (`src/polka/cover/walk.ts`), kit `SpreadBar`.
- Tests: unit — the walk from first/middle/last spread, with and without endpapers; e2e — N1 geometry vs kit DV01/DV02 ≤ 0.5 px + inspector-area paint, N2 vs DV03 boxes, N3 frame screenshot unchanged after `I`.
