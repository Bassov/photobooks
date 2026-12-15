# polka-spread-arrange

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-spread-arrange
Status: done

## Scope

P12 of `rd-prod-w2` (spec §9, with addendum `rd-prod-w2-1` §9 P12 and `rd-prod-w3` P22a's door line): one spread
in Arrange on the new editor's table. UI refs `uikit#/feature/pasteboard-workspace`, `photo-bar`. After K4, K5,
P09p (#1183), P09b (#1194), P09a.

- [ ] `src/polka/editor/slots/Spread.tsx` replaces the stand-in; `spread/SpreadHost.tsx`: kit `OnTable` with the
      product's `Paper` and `side` of a single first or last page; kit `SpreadBar` under it: pager words
      `${pageLabel(i, n)} / ${pagesOf(n)}` and arrows over the book's spreads, first and last off.
- [ ] `spread/usePick.ts`: a click picks a photo; Esc and a click on the table let go; Esc with nothing picked goes
      back to the book (as the kit's `Back to the book` control).
- [ ] `spread/PhotoBarHost.tsx`: kit `PhotoBar` placed by the kit's `placePhotoBar`: `Replace` → `state/replace`,
      a tray tile chosen → op `replace`; `Rotate` → the quarter turn of `photoRotate.ts`; `Caption` → kit
      `CaptionField` → `setFrameCaption`; `Remove` → `unplace`. Each action is one undo step with its name.
- [ ] `layouts/useLayoutsBar.ts` stand-in.
- [ ] Door lines in `src/polka/kitFrame.ts` / `src/polka/kitBook.ts` (+ tests) for `SpreadBar`, `ZoomItem`,
      `PhotoBar`, `placePhotoBar`, `CaptionField`, `OnTable` where not open yet.
- **Browser check:** `e2e/polka-spread-arrange.spec.ts` at 1440 × 900 and 1024 × 768: A1 paper place and size on
  the table equal the kit's scenario "01" (the pair), the bar under it; A2 arrows and ← → move through spreads,
  `Back to the book` and Esc with nothing picked; A3 the six `photo-bar` scenarios, the bar placed by
  `placePhotoBar` (narrow photo, upper edge); A4 Rotate, Caption, Remove each undo in one step with its name; A5
  Replace on: tiles show no cross, a click swaps the photo. Visible Musts are checked by paint (rects /
  `elementsFromPoint`), not DOM counts only.

Lane boundaries: only the files above (+ `state/replace.ts` if its API needs a line). No `uikit/**`, `src/core/**`,
`src/editor/**`, `EditorScreen.tsx`, `frame/barModel.ts`, other slots, `kitFinish.ts`, `kitDesign.ts`,
`.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`; a kit gap or a missing core op goes in the PR body.
`scripts/check-polka-tree.mjs` is held by #1211. Redesign overrides D8 (no interface size checks), D9, D10.6/D10.7.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green.
- `e2e/polka-spread-arrange.spec.ts` covers A1–A5 at 1440 × 900 and 1024 × 768 and passes;
  `pnpm test:e2e:changed:quiet` green.
- PR body lists each Must A1–A5 with its test and the kit parts opened in the doors.

## Done

Shipped A1, A2 (keys, back), A4 Caption, and the doors PaperBox, Slot, OnTable, CaptionField. Not shipped: the pager
bar, A3, A4 Rotate/Remove and A5. They wait on the kit `SpreadBar`/`PhotoBar`/`ZoomItem` passing
`exactOptionalPropertyTypes` (uikit lane) and on the P10 tray tiles.
