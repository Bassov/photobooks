# polka-frames-copy-draw

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-frames-copy-draw
Status: done

## Scope

P23c of Designer Spec `rd-prod-w3` §7 (Musts F4, F7, F8, F9, F11 for these gestures), lane `design`, after P23a
(#1302) and P23b (#1303). UI ref: kit `frame-selection-handles` "A copy carried with Alt", "Drawing a frame",
"Locked"; `frame-context-menu` "Frame deleted", "Three frames deleted". D8: no interface size, no 125/150 % checks.
D9: never raise missing Cyrillic. D10.6: `hand` is never set.

- [x] `design/move/useCopy.ts` (+ test): Alt at the press carries copies (kit `CarriedCopy` over the product's
      paper); `duplicateFramesBy` on release, one undo step; Esc drops them with no step; Alt later in a move
      changes nothing (F4).
- [x] `design/draw/useDraw.ts` (+ test): the Frame tool's drag → `addFrame`, kit `NewFrame` while drawn; under
      5 mm nothing is made; the tool returns to Select.
- [x] `design/select/keys.ts` (+ test): `Ctrl L` → `setFramesLocked`; Del → `removeFrames` with the kit's toast and
      `Undo`; `Ctrl D`, `Ctrl X C V` through `frameClipboard.ts`; `Ctrl [ ]`, `Shift Ctrl [ ]` → `reorderFrames`.
- [x] A locked frame is picked, not moved, sized, turned or deleted; past 3 px the status line says the kit's
      sentence once.
- [x] Wiring: `select/usePress.ts`, `select/SelectLayer.tsx`, `move/useMove.ts`; `src/polka/kitDesign.ts` door line
      `CarriedCopy` (+ its `DESIGN_MODULES` entry).
- [x] `e2e/polka-design-copy-draw.spec.ts`: copy carry + Esc, draw (and under 5 mm), lock rules with the 3 px
      sentence, delete toast + Undo, clipboard keys, order keys; rects within 0.5 px of the kit's stills, paint
      checks for the toast, the carried copy and the new frame's outline.
- **Browser check:** `?ui=polka&testLibrary`, open a spread, `Design`: Alt-drag a frame → a copy lands, the
  original stays, Ctrl Z takes the copy back; `F` and a drag → a new frame; Ctrl L then a drag → the frame stays and
  the status line says so; Del on an unlocked photo frame → `Frame deleted…` with `Undo`.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15 for new functions),
unit tests green, stryker ≥ 85 on own files; `e2e/polka-design-copy-draw.spec.ts` covers the items above and passes;
`e2e/polka-design-select.spec.ts`, `polka-design-size-turn.spec.ts`, `polka-design-surface.spec.ts` still green;
`pnpm test:e2e:changed:quiet` green; the PR body lists each Must with its test and any kit/door gap left out.

## Hard nos

No edit to `design/{text,grid,panel,slots}/**`, `src/polka/editor/{masters,spread}/**`, `src/polka/cover/**`,
`EditorScreen.tsx`, `frame/{Bar.tsx,barModel.ts}`, `design/{DesignHost.tsx,PanelHost.tsx,panelModel.ts,designView.ts,
DesignBar.tsx}`, `src/polka/shortcuts/**`, `state/{view,toasts,carry,replace}.ts`, `.dependency-cruiser.cjs`,
`knip.json`, `src/polka/README.md`, `src/editor/**`, `src/core/**`, `uikit/**`, `quality/**`.

## Done

- `e2e/polka-design-copy-draw.spec.ts` (7 tests) covers F4, F7, F8, F9, the delete toasts, clipboard and order keys;
  the carried copy and the drawn frame are checked against the box that lands in the book, which keeps the check
  stable when snap moves it. The P23a/P23b Design specs stay green. Stryker diff 93.41, no NoCoverage.
- A locked frame among the picked ones now refuses Del, as the Spec says. The old `multi-select` check "Delete with
  three selected, one locked, removes all three" has no twin.
