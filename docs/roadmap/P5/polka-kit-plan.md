# polka-kit-plan

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-plan
Status: done

## Scope

`[prep]` K3 of `rd-prod-w2` (spec §2 R1, §3 count rule, "Doors", K3 row; lane `kit-book`, after K0 #1137 and K1
#1150). No pixel changes: the kit draws what it draws today; no kit e2e edited. Off limits:
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/kitFrame.ts`,
`uikit/src/frame/**`, `uikit/src/cover/**` (read only), `src/polka/{plan,editor,screens,start}/**`, `src/editor/**`,
`src/core/**`.

- [x] New `uikit/src/book/types.ts`: `Frame`, `Layout`, `PageSide`, `Gap` (moved; `demo/layouts.ts`,
      `demo/dropPlaces.ts` re-export them) and `PlanCell { key, kind, label, pages, side?, empty?, missing?, master? }`.
- [x] New `Flatplan/Plan.tsx`: today's grid, keys, menu, carry and gap drawing over `cells`, slots
      `paper(cell, index)`, `cover`, `endpaper(side)`, the cover's note by prop; no demo or `cover/` import.
- [x] `Flatplan/Flatplan.tsx` becomes the wrapper: sample book → cells, `SpreadPaper` into the slot, `cover/demo`
      contexts read here.
- [x] `FlatplanCell.tsx`: note words (with `narrow`) and the endpaper picture by props; no `cover/` import;
      `noteTip.ts`, `endpapers.ts` own constant and types.
- [x] `MOVE_MS` moves to `Flatplan/take.ts` (`demo/useLayouts.ts` re-exports it).
- **Browser check:** none (no pixel change; the kit's flatplan e2e specs pass unedited).

## Done when

- Unit tests: `Plan` calls its slots per cell kind (paper per spread, cover, back, endpaper by side) and draws the
  labels, notes and the cover note; the moved helpers.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; `Flatplan`
  renders through `Plan` with no own data; the kit's flatplan e2e specs pass unedited.

## Done

- 2026-12-14: `Plan` over `PlanCell`s with slots (`paper`, `cover`, `back`, `endpaper(side)`, `coverNote`,
  `onOpenEndpaper`, `shuffleOff`) and the exported `EndpaperPaper`; `Flatplan` the sample book's wrapper (a cell per
  spread cached, so one changed spread redraws one cell); `FlatplanCell.note`; `book/types.ts`. `rowFor` stays in
  the demo (it reads the demo's layouts). No door lines yet: `BOOK_MODULES` in `check-polka-tree.mjs` pins them
  (off limits here, as K1).
