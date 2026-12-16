# polka-frames-select-move

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-frames-select-move
Status: done

## Scope

P23a of Designer Spec `rd-prod-w3` §1–§4 (R4, R5), §7 (Musts F1–F4, F10–F12 as they apply to select and move).
UI ref: kit `frame-selection-handles` "Frame selected", "Under the pointer", "Three frames", "Three frames, one
locked", "Marquee", "Moving a frame"; `layout-grids-render-snap` for the snap words. D8: no interface size, no
125/150 % checks. D9: never raise missing Cyrillic. D10.6: `hand` is never set; pan is Space or `H` held.
P23b (size, turn) and P23c (copy, draw, lock keys) are later items.

- [ ] `src/polka/editor/design/slots/Select.tsx` (+ the Select line of `slots/slots.test.ts`): the stand-in
      becomes the real select layer.
- [ ] `src/polka/editor/design/select/usePress.ts` (+ test): click picks, Shift click adds or takes away, a press
      on the table lets go, Esc lets go; marquee by the product's `marquee.ts`; no Ctrl A, no Tab between frames.
- [ ] `src/polka/editor/design/select/SelectLayer.tsx` (+ test): what the kit `Layers` is given: hover, handles
      by `handleSet` at the frame's on-screen size, group box, lock marks.
- [ ] `src/polka/editor/design/move/useMove.ts` (+ test): a drag starts after 3 px and dispatches `moveFrames`
      with one coalesce key (one undo step; Esc while held restores by `dropStep`); arrows 1 mm, Shift 10 mm,
      each one step.
- [ ] `src/polka/editor/design/move/snap.ts` (+ test): the product's `snapIndex` / `gridSnap` → the kit's
      `SnapState` with the Designer's words (`page edge`, `fold`, `frame middle`, `spread middle`, `guide`,
      `column N`, `row N`, `frame edge`, `page middle`; no `margin`); Alt is no bypass.
- [ ] Selection is today's `frameSelection` store; `frameClipboard.ts`, `frameArrange.ts`, `inspectorModel.ts`
      used as they are (R4); `frameGesture.ts`, `frameHandleGesture.ts` are not used.
- [ ] Proposal: measure R5 (a held move over 16.7 ms per frame on the 20-page test book → the Spec's fallback);
      the number in the proposal and the PR body.
- [ ] `e2e/polka-design-select.spec.ts`: F1 (outline, handles, box rects and colours within 0.5 px of the kit's
      still, paint checks), F2, F3's move half, F4, F10, F11 (the select/move behaviours of `multi-select`,
      `free-frames`, `arrange-lock` with a place, each named in the PR body), F12.
- **Browser check:** `?ui=polka&testLibrary`, open a spread, click `Design`; click a frame: outline and handles;
  Shift click a second: group box; drag one: it moves with a snap line and label, Ctrl Z returns it in one step;
  press on the table: the selection goes.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15 for new functions),
unit tests green, stryker ≥ 85 on own files; `e2e/polka-design-select.spec.ts` covers the Musts above and passes;
`e2e/polka-design-surface.spec.ts` and `e2e/polka-design-panel.spec.ts` still green; `pnpm test:e2e:changed:quiet`
green; the PR body lists each Must with its test, the R5 measurement, and any kit/door gap left out.

## Hard nos

Off limits: `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`,
`design/{PanelHost.tsx,panelModel.ts,panel/**}`, `design/DesignHost.tsx` but for the select wiring (`SelectLayer`
around the kit `Layers`, `usePress` on `DesignTable`: P22a left the Select slot no channel to either), other `design/slots/*.tsx`,
`src/polka/editor/{tray,plan,spread,layouts,making,missing,paper,masters}/**`, `state/{view,toasts,carry,replace}.ts`
(call only), `src/editor/**`, `src/core/**`, `frame/barModel.ts`, `uikit/**`, `vite.config.ts`, `quality/**`.
Door lines in `src/polka/kitDesign.ts` (+ test) only if a kit part is not exported yet.
