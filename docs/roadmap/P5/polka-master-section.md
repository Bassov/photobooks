# polka-master-section

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-master-section
Status: done

## Scope

`[feature]` P31c of `rd-prod-w4` (spec §6 P31c = the behaviour; Musts T7, T11, T12 `default-master` as far as the
section applies; §5 `design/panel/slots/Master.tsx`). Lane `masters`. D8: no interface size. D9: book-page faces
stay Inter, Lora. Off limits: `src/polka/kitDesign.ts` + test, `design/panel/slots/{Frame,Caption,Several}.tsx`,
`design/panel/slots/slots.test.ts`, `design/panel/{Caption,Frame,Several}Panel*`, `frameValues*`, `usePicked.ts`,
`panel/testing/**`, `scripts/check-polka-tree.mjs`, `design/text/**`, `uikit/**`, `e2e/polka-master-tags.spec.ts`,
`src/core/**`, `src/editor/**`, `src/site/**`, `src/shelf/**`, `.dependency-cruiser.cjs`, `knip.json`,
`vite.config.ts`, `package.json`, `quality/**`, `playwright.config.ts`. `masters/useApplyMaster.ts`: use as is.

- [x] `src/polka/editor/masters/SectionHost.tsx` + unit tests: kit `MasterSection` for the panel's spread; the select
      `A Default` … `None` → `useApplyMaster` (the same function as a tag pick: one step, the kept sentence with
      `Undo` when copies stay, nothing when none); `Edit master` → opens the master, off with no master (off with
      the kit's reason while P32a's edit screen is not on main); `changes` empty until P33b.
- [x] `src/polka/editor/design/panel/slots/Master.tsx` + unit test: renders `SectionHost` in the Spread panel.
- [x] The Spread panel's grid source reads `From master` / `Custom` against the spread's real master (P24a's fields
      read, not edited).
- [x] `e2e/polka-master-section.spec.ts`: T11 (select 170 × 28, `Edit master` 90 × 28, rects and computed type
      within 0.5 px of the kit's `inspector` "Spread"; a pick equals a tag's pick, one undo step), T7 through the
      section, the grid source line, `default-master` written for the new screen.
- **Browser check:** `?ui=polka&testLibrary`, open a book, Design, nothing picked: the Spread panel shows the Master
  section; the select changes the spread's master (toast with Undo when copies stay); `None` turns `Edit master`
  off.

## Done when

- Typecheck, deps, knip, `pnpm check:polka-tree`, lint, unit tests of each new file, stryker ≥85 on own files,
  `e2e/polka-master-section.spec.ts`, `polka-master-tags`, `polka-masters-row`, `polka-design-grid*` and
  `pnpm test:e2e:changed:quiet` green; every Must above works as written or is listed in the PR body with why.

## Done

Section shipped through `SectionHost` + `slots/Master.tsx`; P24a had left no render line, so `SpreadPanel.tsx`
got it, and `masters/section.css` copies the kit's three Master-row rules (as `grid/grid.css` does). Held back:
`Edit master` reads on with a master and opens nothing until P32a (the kit offers no off-with-reason state); the
kit's "Spread" still lists two changed items, so T11 compares the section's width and parts, not its height (P33b).
