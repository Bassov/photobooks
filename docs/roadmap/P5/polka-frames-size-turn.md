# polka-frames-size-turn

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-frames-size-turn
Status: done

## Scope

P23b of Designer Spec `rd-prod-w3` §1–§4 (R4, R5), §7 (Musts F3 sizing half, F5, F6, F10–F12 as they apply to size
and turn). UI ref: kit `frame-selection-handles` "Sizing, caught by a column", "Turning, 6°", "Turning with Shift,
15°", "The cursor at each corner", "Small frame, four corners", "One short side", "Small and locked", "One short
side, turned 8°", "Beside a corner", "Small group". D8: no interface size, no 125/150 % checks. D9: never raise
missing Cyrillic. D10.6: `hand` is never set. P23c (copy, draw, lock / delete keys) is a later item.

- [ ] `src/polka/editor/design/size/useSize.ts` (+ test): eight handles → the product's `resizeRectByHandle`;
      Shift keeps the proportions, Alt sizes from the centre (Designer decision, kept); smallest 5 mm, text
      10 × 4.5 mm; the frame may reach the bleed; one step `Size frame`; sizing snap through `move/snap.ts`.
- [ ] `src/polka/editor/design/turn/useTurn.ts` (+ test): no turn handle; the kit's `turnCorner` places and
      `cursorFor` images; the angle counts from the press; a free turn rounds the angle to whole degrees, Shift
      steps 15°, −180 reads 180; the status line says the kit's `angleWords`; `rotateFrame`, one step `Turn frame`.
- [ ] `src/polka/editor/design/size/small.ts` (+ test): the kit's four handle sets by `handleSet` (48 px rule,
      unrounded); hit squares a quarter of a side under 30 px; a frame under 2 px on screen: the nearer handle wins.
- [ ] Wiring only in `design/select/usePress.ts`, `design/select/SelectLayer.tsx` (+ tests). Every gesture is one
      undo step; Esc while held restores with no step (R5). A locked frame is picked, not sized or turned.
- [ ] `src/polka/editor/frame/status.ts` (+ test), one rule: the status line shows `Angle N°` (today's pill filter
      hides it), the degrees marked live as the kit's `<b>`.
- [ ] `e2e/polka-design-size-turn.spec.ts`: F3 sizing half, F5, F6 (47.99 and 48 px), F10 sizing over the page
      edge reaches the bleed, F11 (`frame-resize-esc`, `canvas-frame-chrome`, the size/turn ones of `free-frames`,
      `arrange-lock` with a place, each named in the PR body), F12; rects within 0.5 px of the kit's still, paint
      checks for what is seen.
- **Browser check:** `?ui=polka&testLibrary`, open a spread, click `Design`; click a frame and drag a corner
  handle: it sizes, Ctrl Z returns it in one step; Esc while dragging restores it; hover just outside a corner: the
  turn cursor; drag there: the frame turns and the status line reads the angle.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15 for new functions),
unit tests green, stryker ≥ 85 on own files; `e2e/polka-design-size-turn.spec.ts` covers the Musts above and passes;
`e2e/polka-design-select.spec.ts`, `polka-design-surface.spec.ts`, `polka-design-panel.spec.ts` still green;
`pnpm test:e2e:changed:quiet` green; the PR body lists each Must with its test and any kit/door gap left out.

## Hard nos

Off limits: `src/polka/kitDesign.ts` (+ test), `scripts/check-polka-tree.mjs` (+ test), `.dependency-cruiser.cjs`,
`knip.json`, `src/polka/README.md` (needed lines go in the PR body),
`design/{DesignHost.tsx,PanelHost.tsx,panelModel.ts,designView.ts,DesignBar.tsx}`, `design/panel/**`,
`design/grid/**`, `design/slots/**`, `design/text/**`, `design/state/typing.ts`, `src/polka/shortcuts/**`,
`src/polka/editor/{tray,plan,spread,layouts,making,missing,paper,masters}/**`, `state/{view,toasts,carry,replace}.ts`
(call only), `src/polka/{start,cover,finish,settings,preview}/**`, `src/shelf/**`, `src/site/**`, `src/editor/**`
(use only), `src/core/**`, `frame/barModel.ts`, `uikit/**`, `vite.config.ts`, `quality/**`,
`e2e/polka-master-tags.spec.ts`. `frame/stepWords.ts`: one line only if a Must finds a step word is not the kit's.
