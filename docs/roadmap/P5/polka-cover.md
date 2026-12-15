# polka-cover

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-cover
Status: done

## Scope

P34a of Designer Spec `rd-prod-w5` §5 (UI ref `uikit#/feature/cover-editor`; D8: no interface size, V8 not
applicable unless the saved size setting still exists; D9: the book's faces). After KC2, KC3, P09b, P10
`polka-tray` (#1241), P11b `polka-whole-book` (#1234).

- [ ] `src/polka/editor/slots/Cover.tsx` replaces the stand-in; new `CoverScreen.tsx`: the kit's `CoverSetView` on
      the kit's `Table`, `CoverBarView`, `TableNote`.
- [ ] `coverModel.ts`: the book → the kit's `Cover` (design by R4, colour = `backFill`, title, back and spine texts,
      the photo with its crop, `safe` from `bookCoverGeometry`); `faces.ts`: `Lora`, `Lora Italic`, `Inter` ↔
      `serif`, `serif-italic`, `sans`; `shopOf.ts`: a print profile → the kit's `Shop`, the spine's mm from
      `bookCoverGeometry`; `CoverFaceHost.tsx`: one face from the book, for cells and tiles. Unit tests beside each
      `.ts`.
- [ ] The font button opens the kit's list (no `Add a font file…`); a pick → `setCoverStyle { titleFont }`, one undo
      step. The bar's pager: Previous off, Next a stand-in until P36b.
- [ ] One line in `plan/PlanHost.tsx`: the Cover cell opens the Cover; its `cover` slot is `CoverFaceHost`.
- **Browser check:** `?ui=polka&testLibrary`, whole book → Cover cell: back, spine, front and the note
  `Spine … mm for … pages`; open the font list, pick `Inter`, undo.

Lane: own the files above + `e2e/polka-cover.spec.ts`. Off limits: `src/polka/finish/**` (the `cover` line of
`shows.ts` is the next cover item's), `missing/**`, `tray/**`, `plan/**` but the one line, `spread/**`, `design/**`,
`settings/**`, `uikit/**`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`,
`src/polka/README.md`; door lines only in `src/polka/kitCover.ts`.

## Done when

`e2e/polka-cover.spec.ts` green against `/uikit/#/full/cover-editor?scenario=<name>&still=1` (rects and type within
0.5 px, the same words): V1 "Cover" rects, gaps and the note (paint check); V2 "120 pages" note, a table shop's
note; V3 "No photo" (paint check); V4 "Title font list" rows, no `Add a font file…`, a pick is one undo step; V5
"Window 1024", "Short window"; V6 the safe frame's hinge edge 8 mm × zoom, the others 5 mm; V7 `Байкал` drawn in
`Lora Variable` or `Inter Variable`; V9 the whole book's cover cell equals the kit's (paint check). Unit tests of
`coverModel`, `faces`, `shopOf`. `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
