# design-r97-endpaper-cells

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r97-endpaper-cells
Status: done

## Scope

Designer parity rd-prod-w5 p1 NOT PASS, M289: in the new editor's whole book a click or Enter on the front or the back
endpaper cell left the whole book on screen (`src/polka/plan/PlanHost.tsx`: "the endpapers open nothing yet (P36)";
`onOpen` opened spreads only). Kit ("Whole book: endpaper cells"): one click, or Enter on the cell, opens that sheet.

- [ ] `src/polka/plan/PlanHost.tsx`: the kit `Plan`'s `onOpenEndpaper` = `openEndpaper(side)` (as the pager); the
      endpaper paper `opens` (pointer cursor); the P36 stand-in line gone
- [ ] Unit (`PlanHost.test.tsx`): a click on the front cell opens the front sheet, Enter on the back cell the back one,
      Space opens nothing; both endpapers carry `data-opens`
- [ ] e2e `e2e/polka-whole-book-endpapers.spec.ts` at 1440 × 900 on the sample book: click front → front sheet, Enter
      on back → back sheet (and the reverse pair), the sheet painted on top (`elementsFromPoint`), focus after opening
      equal to the kit's
- **Browser check:** whole book, click the front endpaper cell → Front endpaper screen; Esc back, focus the back cell,
  Enter → Back endpaper screen
- **Done when:** the tests above pass; typecheck, deps, knip, lint, stryker ≥85 on touched files,
  `pnpm test:e2e:changed:quiet` green; PR body lists M289 with its tests and every opener (pointer, Enter; the kit has
  no Space opener)
- **Hard nos:** no edits under `src/polka/cover/**`, `EditorScreen.tsx`, `masters/**`, `uikit/**`, `e2e/kit-*`; no
  interface size (D8)
- **UI kit:** "Whole book: endpaper cells" (`uikit/src/cover/scenarios/endpapers/02-endpaper-photo.ts`,
  `uikit/src/book/Flatplan/Plan.tsx` `onOpenEndpaper`)
