# polka-layouts-bar

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-layouts-bar
Status: done

## Scope

P15b of `rd-prod-w2` (spec §10 P15, the layout-change rule, Musts Y1, Y2, Y5, Y6; single pages: `rd-prod-w2-1`
§3.4): the spread bar's layouts row and `Shuffle` in Arrange. UI ref `uikit#/feature/layouts-shuffle` "01" (the
kit's `#/demo` Arrange bar: `LayoutPicker` of `LayoutThumb`s). D8 override: no interface size checks. P15c (the
Layouts sheet) and P16b (Custom) are later items.

- [x] `src/polka/editor/layouts/useLayoutsBar.ts` (replaces the stand-in, + test): the row = the first of
      `layoutsThatSuit` that fit the bar (the kit's three), the present one marked; a click → the layout (one undo
      step, named); `Shuffle` → `nextShuffle`; off (`null`, Shuffle off) with one layout or no photo; keys ⇧[ ⇧]
      through `installLayoutCycleKeys` (called, not edited). Wired in `slots/Spread.tsx` and `SpreadHost.tsx`
      (the `onShuffle` prop of the kit `SpreadBar`).
- [x] `src/polka/editor/layouts/thumbs.ts` (+ test): the engine's slots → the kit's `Layout` fractions; a single
      page draws the page (43 × 32, `Layouts for this page`).
- [x] Layout change rule: photo and its settings stay, a turn resets, frame style stays, text frames stay; a photo
      with no frame returns to the tray and the editor says `<n> photos left in the tray`.
- [ ] Door: `LayoutThumb` through `src/polka/kitBook.ts` (one line after `LayoutsSheet/words`) and
      `scripts/check-polka-tree.mjs` `BOOK_MODULES` (one line), `kitBook.test.ts` count.
- **Browser check:** `e2e/polka-layouts-bar.spec.ts` at 1440 × 900 and 1024 × 768: Y1 the row and `Shuffle` equal
  "01" (rects, the marked tile, tooltips, no native `title`); Y2 Shuffle from the first walks every layout once,
  then returns, one named undo step each; Y5 a 4-photo spread to a 2-frame layout: two photos back in the tray,
  the sentence; Y6 the behaviours of `e2e/cycle-layouts.spec.ts` (5) and `e2e/template-unplace.spec.ts` (3) on
  the new screen. Visible Musts are checked by paint (rects / `elementsFromPoint`).

Lane boundaries: only the files above and `e2e/polka-layouts-bar.spec.ts`. No `uikit/**`, `src/core/**`,
`src/editor/**`, `state/**`, `frame/**`, `EditorScreen.tsx`, `knip.json`, `.dependency-cruiser.cjs`; a kit gap goes
in the PR body.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green, stryker ≥85 on own files.
- `e2e/polka-layouts-bar.spec.ts` covers Y1, Y2, Y5, Y6 at both sizes and passes; `e2e/polka-spread-arrange.spec.ts`
  and `e2e/polka-photo-bar.spec.ts` still green; `pnpm test:e2e:changed:quiet` green.
- PR body lists each Must with its test and any kit/door gap left out.

## Done

Shipped Y1 (three tiles as "01", the present one pressed, tooltips 14 px above, no native title), Y2 (Shuffle walks
the list that suits once and returns, one `Change the layout` step each), Y5 (through the layouts seam `take`: the
sheet is P15c), Y6 (⇧[ ⇧] through `installLayoutCycleKeys`, the presses one step, caption kept; no photo: no row,
Shuffle off; a change that drops none says nothing). Not shipped: the `LayoutThumb` door line: kit
`book/LayoutThumb` fails the app's strict typecheck (`data-force` under `exactOptionalPropertyTypes`) and `uikit/**`
was off limits, so the tile is composed from `ui/Toolbar` `LayoutThumb` + `Tooltip`. The sentence is a toast (the
table's status line shows pill statuses only, `frame/status.ts` off limits).
