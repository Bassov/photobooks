# polka-place-replace

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-place-replace
Status: done

## Scope

P13 of `rd-prod-w2` (spec §9 P13; addendum `rd-prod-w2-1` §9: no gap before page 1 or after the last page): photos
carried by pointer in the new editor (`src/polka/editor/`) from a tray tile (one or several) or from a frame, and
dropped onto the spread or into a gap of the whole book, with the kit's drop places, words and timing. UI ref
`uikit#/feature/drag-place-replace` (8 scenarios) and the kit's `#/demo` carry (`book/Carried`, `PageDrop`,
`InsertLine`, `DropWord`). D8 override: no interface size checks. P14 (crop) is a later item.

- [ ] `src/polka/editor/spread/useCarry.ts` (+ test): the pointer carry from a tile, several tiles, a frame; the
      kit's `Carried` (lift, Esc and a drop on nothing go back in the kit's time); it fills `state/carry`'s
      behaviour (`over`, `gap`; a missing setter may be added in `state/carry.ts`, no other `state/**` file).
- [ ] `src/polka/editor/spread/dropPlaces.ts` (+ test): today's `src/editor/dropTargets.ts` rules as the kit's
      places: a frame, the white of a page (`PageDrop`), a gap of the whole book (`InsertLine`), a full spread
      (6 photos) that takes none; no gap before page 1 or after the last page; the kit's words.
- [ ] `src/polka/editor/spread/placeOps.ts` (+ test): `place`, `replace`, `swap`, `fillSpread`,
      `insertSpreadWithAssets` (layout by `bestLayout`); each drop one named undo step.
- [ ] `src/polka/editor/spread/CarryLayer.tsx` mounted from `spread/SpreadHost.tsx`; the whole book's gap through
      what `PlanHost` exposes (`TrayHost`, `PlanHost` not edited; a missing hook point is named in the PR body).
- [ ] Door: `book/Carried/Carried`, `book/PageDrop/PageDrop` in `src/polka/kitBook.ts` (after `InsertLine`), in
      `scripts/check-polka-tree.mjs` `BOOK_MODULES` and `kitBook.test.ts`.
- **Browser check:** `e2e/polka-place-replace.spec.ts` at 1440 × 900 and 1024 × 768: D1 a tile to an empty frame,
  to a filled one (replace; the old photo back in the tray), frame to frame (swap); D2 three tiles on a page: the
  kit's drop place (painted) and the result by `fillSpread`; D3 a tile into a gap of the whole book: a new spread
  there by `bestLayout`, no gap before page 1 / after the last page; D4 seven photos: the kit's sentence, nothing
  placed past six; D5 Esc: the carried returns in the kit's time (painted); D6 source tiles at 20 % (painted); D7
  the behaviours of `e2e/drag-place.spec.ts` and `e2e/drag-swap.spec.ts` (12 tests) on the new screen.

Lane boundaries: only the files above and `e2e/polka-place-replace.spec.ts`. Off limits: `src/polka/editor/tray/**`,
`src/polka/plan/**`, `making`, `design`, `missing`, `layouts`, other `state/**`, `frame/**`, `EditorScreen.tsx`,
the other `kit*.ts` doors, `.dependency-cruiser.cjs`, `knip.json`, `src/editor/**`, `src/core/**`, `uikit/**`,
`e2e/drag-place.spec.ts`, `e2e/drag-swap.spec.ts`; a kit gap goes in the PR body.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green, stryker ≥85 on own files.
- `e2e/polka-place-replace.spec.ts` covers D1–D7 at both sizes and passes; `e2e/polka-spread-arrange.spec.ts`,
  `e2e/polka-photo-bar.spec.ts`, `e2e/polka-layouts-bar.spec.ts` still green; `pnpm test:e2e:changed:quiet` green.
- PR body lists each Must with its test and any kit/door gap left out.
