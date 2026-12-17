# polka-text-picks

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-text-picks
Status: done

## Scope

P27c of Designer Spec `rd-prod-w3` §1–§4 (R4, R5, R6), §10 (Musts X4–X6). UI ref: kit `text-frames` "Picked by a
drag", "Word picked", "Picked with Shift and the arrows", "Pick into the hidden line", "Body: a picked Enter", "Small
frame, a word picked", "Sized while typing", "Small frame, typing", "Small frame at 160 %". D8: no interface size, no
125/150 % checks. D9: never raise missing Cyrillic. The Text panel is P27d.

- [x] `src/polka/editor/design/text/usePicks.ts` (+ test): on the frame typed in, a drag across the words, a double
      click (a word, the kit's `letterAt` → `indexAt` → `wordAt`), a triple click (a paragraph, the kit's
      `paragraphAt`; a Title's whole text) and a Shift click (the pick grows from where it began) set the field's
      selection by the kit's `placeAt`; a turned frame is read with its turn taken off. Shift ← → ↑ ↓, Ctrl Shift ← →,
      Shift Home / End, Ctrl A and Ctrl C X V stay the field's own (system clipboard); a live part is copied as its
      `{tag}` and a pasted `{tag}` lands as the part.
- [x] `src/polka/editor/design/text/TypingLayer.tsx`: every picked Enter piece drawn (the kit's `TextMarks` with the
      frame's style); a turned frame measured with its turn taken off (the engine's frame read upright).
- [x] `src/polka/editor/design/text/useSizeWhileTyping.ts` (+ test): the handles stay while typing; `Size frame` is
      its own one step and the words are kept; Esc with a handle held restores the size and does not end typing;
      keys print nothing while a handle is held.
- [x] `e2e/polka-design-text-picks.spec.ts`: X4 (the six pick stills' ground rows against their glyphs within 0.5 px
      of the kit), X5 (copy in the frame, paste into another field through the real clipboard; a live part as its
      `{tag}`), X6 (the three sizing stills; the size one undo step, words kept; Esc with a handle held restores and
      keeps typing).
- **Browser check:** `?ui=polka&testLibrary`, open a spread, click `Design`; double click a text frame's words: the
  word is picked; drag across two lines: the ground follows; Ctrl C, paste in the address bar: the words; pull the S
  handle while typing, press Esc before letting go: the size comes back and the caret still blinks.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15), unit tests green for
each new file, stryker ≥ 85 on own files; `e2e/polka-design-text-picks.spec.ts` covers X4–X6 and passes;
`e2e/polka-design-text.spec.ts`, `polka-design-select.spec.ts`, `polka-design-surface.spec.ts` still green;
`pnpm test:e2e:changed:quiet` green; the PR body lists each Must with its test and any line left for a door / other
lane.

## Hard nos

Off limits: `src/polka/kitDesign.ts` (+ test), `design/slots/**` (the new hooks hang off `useTextTool` and
`TypingField`), `design/grid/**`, `design/panel/**`, `design/{DesignHost.tsx,PanelHost.tsx,panelModel.ts}`, `src/polka/shortcuts/**`,
`frame/barModel.ts`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`,
`design/{turn,move}/**`, `src/core/**`, `src/editor/**`, `src/shelf/**`, `src/site/**`,
`src/polka/{start,cover,finish,settings,preview}/**`, `uikit/**`, `vite.config.ts`, `package.json`, `quality/**`.
`design/select/{usePress.ts,SelectLayer.tsx}`, `design/size/**`: a hook-in line at most, named in the PR body.

## Done note

Picks (`usePicks`), the `{tag}` clipboard (live frames only) and sizing while typing (`useSizeWhileTyping`) hang off
`useTextTool` / `TypingField`; `TypingLayer` tags a turned frame `data-turned`. X4–X6 in
`e2e/polka-design-text-picks.spec.ts`. No edits to select, size, slots or `kitDesign.ts`; no door follow-up.
