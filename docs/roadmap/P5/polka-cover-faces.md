# polka-cover-faces

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-cover-faces
Status: done

P35c (rd-prod-w5 §6, lane `cover-faces`): one cover face everywhere. The Books tile and Finish's side draw the same
face as the whole book's Cover cell and the Cover screen, if they draw a cover of their own today. A surface that
shows a book other than the open one (Books tile) reuses the face's pure parts with that book's data, not
`CoverFaceHost`'s open-book hooks.

## Scope

- [ ] `src/polka/start/TileCover.tsx` (+ test, + `.css` only to remove rules the face replaces): the tile draws the
      kit's cover face from what the book's `BookSummary` holds (the cloth colour, the title and its font, the front
      photo at its centre, the design R4 reads). A picked design (B, D), the photo's crop and a front text other than
      the title are not in `BookSummary` (`src/project`, outside this lane): named in the PR body.
- [ ] `src/polka/finish/**` face lines (`bookSide.ts`, `shows.ts` or the component drawing the side's face; + tests):
      the side draws the same face, if it draws a cover of its own today.
- [ ] `src/polka/cover/CoverFaceHost.tsx` only if a split is needed (one export, no behaviour change for the cell).
- [ ] `e2e/polka-cover-faces.spec.ts` (new): the same book's face in the tile, the cell, the sheet and on the table
      differs only by size (rects scaled to one width; paint at fixed points: design band, title, photo).
- **Lane boundaries:** no other `src/polka/cover/**`, `src/polka/plan/**`, `src/polka/editor/**`, `src/core/**`,
  `src/editor/**`, `src/shelf/**`, `src/site/**`, `uikit/**`, `state/**` (call only), check-polka-tree, depcruise,
  knip, `src/polka/README.md`, `vite.config.ts`, `openspec/specs/**`. A surface with no cover of its own is left and
  named in the PR body.
- **Done when:** `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green;
  `e2e/polka-cover-faces.spec.ts` passes; existing `e2e/polka-start*`, `polka-finish*`, `polka-cover*` specs that
  touch the tile/side still green; `pnpm test:e2e:changed:quiet` green; the PR body lists each surface as switched
  or left out with why.
- **Perf:** no new main-thread work beyond the kit face per tile; photos come from the existing thumb path.
- **Browser check:** Books screen tile and Finish's side next to the Cover cell / Cover screen of the same book:
  same design, colour, title and photo, only the size differs.
- **Hard nos:** D8 (Owner 2026-12-05): no interface size, no 125/150 % checks.
