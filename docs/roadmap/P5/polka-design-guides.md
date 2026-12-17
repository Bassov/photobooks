# polka-design-guides

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-design-guides
Status: done

## Scope

P24b of Designer Spec `rd-prod-w3` §8 (Musts G1–G8; P24a's grid merged: G1/G2/G6/G7 only where guides or rulers
take part), lane `design-grid`, after P23a and P24a. UI ref: kit `layout-grids-render-snap` "A guide moved and taken
away", "A master's guide", "Snap on a guide", "Snap to a column", "Snap off", "Equal gaps". D8: no interface size,
no 125/150 % checks. D9: never raise missing Cyrillic.

- [ ] `design/slots/Guides.tsx` + `design/guides/GuidesLayer.tsx` (+ tests): kit `GuideLine`, `Rulers` with
      `rulersMath`'s origin and the kit's ticks (door lines already in `src/polka/kitDesign.ts`).
- [ ] `design/guides/useGuides.ts` (+ test): pulled out of a ruler → `addGuide`, step `Add guide`; a drag →
      `moveGuide`; let go on its ruler → `removeGuide`; a locked guide and a master's guide do not move
      (`Guide locked`); guides have no selected state. `addGuide`, `moveGuide`, `removeGuide` are steps in
      `bookHistory.ts` already: no edit there.
- [ ] `e2e/polka-design-guides.spec.ts`: G3 (three steps undone in order, `Add guide` named), G4 (snap on a guide /
      column / off / equal gaps: lines and labels), G5 (a master's guides in the master's colour, not movable), G8
      (`guides` (7), `rulers` (5), `guides-overhang` (2) behaviours with a place); rects within 0.5 px of
      `/uikit/#/full/<slug>?scenario=<name>&still=1`; paint checks for what is seen.
- **Browser check:** `?ui=polka&testLibrary`, open a spread, `Design`, Shift R: the rulers show; pull a guide out of
  the top ruler, move it, drop it back on the ruler: it is gone; Ctrl Z three times brings it back, moves it back and
  takes it away.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15), unit tests green,
stryker ≥ 85 on own files; `e2e/polka-design-guides.spec.ts` covers its Musts and passes;
`e2e/polka-design-grid.spec.ts`, `polka-design-select.spec.ts` still green; `pnpm test:e2e:changed:quiet` green; the
PR body lists each Must with its test.

## Hard nos

No edit to `e2e/kit-*`, `e2e/design-r*`, `e2e/direct-crop-pinned.spec.ts`, `playwright.config.ts`, `uikit/**`,
`docs/research/**`, `design/photo/**`, `design/slots/Crop.tsx`, `src/polka/kitDesign.ts`, `scripts/check-polka-tree.mjs`,
`knip.json`, `src/polka/editor/shortcuts/rows.ts`, the files of P25c, P27d, P26.
