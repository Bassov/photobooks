# polka-design-grid

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-design-grid
Status: done

## Scope

P24a of Designer Spec `rd-prod-w3` §8 (Musts G1, G2, G6, G7 and G8's `layout-grids-*` part) and §9 I1 "Spread".
UI ref: kit `layout-grids-render-snap`, `layout-grids-settings`, `inspector` "Spread". D8: no interface size, no
125/150 % checks. D9: never raise missing Cyrillic.

- [ ] `src/polka/editor/design/grid/gridValues.ts` (+ test): the engine's grid ↔ the kit's `GridKey` numbers (map M),
      the master's letter or none, `From master` / `Custom`, the dots, `Same on all sides`, Background's swatch, and
      the op each field writes (`setSpreadGrid`, `resetSpreadGrid`, `setBookGrid` with no master,
      `setSpreadBackground`).
- [ ] `src/polka/editor/design/grid/GridLayer.tsx` + `design/slots/Grid.tsx` (+ tests): the kit `GridUnder` from the
      engine's resolved grid per page in `Paper`'s `under` (over the page colour, under the photos), on while the
      bar's Grid is on; a single page shows its own half.
- [ ] `src/polka/editor/design/grid/SpreadPanel.tsx` + `design/panel/slots/Spread.tsx` (+ tests): the kit
      `GridSection` and `BackgroundSection` with nothing picked; a book with no master gets the kit's "A spread with
      no master" form; a number outside its range is the kit's (the nearest allowed one).
- [ ] Door lines `src/polka/kitDesign.ts` (+ test) for `Inspector/grid`, `GridSection`, `BackgroundSection`.
- [ ] `e2e/polka-design-grid.spec.ts`: G1, G2, G6, G7, I1 "Spread" and the `layout-grids-*` behaviours with a place.
- **Browser check:** `?ui=polka&testLibrary`, open a spread, click `Design`: cyan columns and rows lie under the
  photos; `Ctrl '` hides them; the panel reads Grid (Columns … Outside) and Background; type 3 in Columns: three
  columns per page; `Ctrl Z` returns them; Arrange's Spacing Gap and Design's Gutter read one number.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15 for new functions), unit
tests green, stryker ≥ 85 on own files; `e2e/polka-design-grid.spec.ts` covers the Musts above and passes;
`e2e/polka-design-panel.spec.ts` still green; `pnpm test:e2e:changed:quiet` green; the PR body lists each Must with
its test and any kit/door/host gap left out.
