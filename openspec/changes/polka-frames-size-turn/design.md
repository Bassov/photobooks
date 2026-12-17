## Decisions

1. Sizing (`size/useSize.ts`) follows `move/useMove.ts` (R5): each pointer move dispatches `resizeFrameKeepPhoto` for
   `resizeRectByHandle(from, …)` with one coalesce key, label `Size frame`; Esc → `discardStep`. Text frames held at
   10 × 4.5 mm. Upright free sizing snaps its moving edges via a new `snapSize` (`snapEdges`) in `move/snap.ts`.
2. The set a sizing drag began with is held (kit `Layers` `handles`) in a flag store `SelectLayer` reads.
3. Turning (`turn/useTurn.ts`) is the kit `TableTurn` that `usePress` hands `DesignTable`: kit `turn.ts` for place,
   cursor and angle; `rotateFrame` per move, one key, label `Turn frame`. Status `Angle N°` by `setEditorStatus`;
   `frame/status.ts` lets it through.
4. `size/small.ts`: the product's hit test over the kit's squares (short sides, nearer handle wins).
5. Locked frames: no handles (kit), no turn place, no sizing.
6. UI: kit parts only (`Handles`, `TurnCursor` images, `SnapLine`/`SnapLabel`); no new token or primitive in
   `docs/design.md`.

## Touch-set & Test Plan

- Files: `src/polka/editor/design/size/{useSize,small}.ts`, `turn/useTurn.ts`, `select/{usePress.ts,SelectLayer.tsx}`,
  `move/snap.ts`, `move/useMove.ts` (export `shownGuides`), `frame/status.ts` (+ tests);
  `e2e/polka-design-size-turn.spec.ts`.
- Tests: unit per module; e2e empty / happy / interact as the proposal, Musts F3, F5, F6, F10–F12; skill `ui-review`.
