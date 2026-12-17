# polka-master-edit

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-master-edit
Status: done

## Scope

P32a of Designer Spec `rd-prod-w4` §7 (Musts E1, E2, E3, E4, E5, E8; E6, E7, E9, E10 are P32b's), lane
`master-edit`, after P31a, KM3, P22b, P23a, P24b. UI ref: kit `parent-spreads` "Master A", "Master B", "Page numbers
switched off", "Frame tool under the pointer", "New master". D8: no interface size, no 125/150 % checks. D9: never
raise missing Cyrillic. Proposal (§9 note 3) in the PR body.

- [x] `slots/MasterEdit.tsx`, `masters/edit/{MasterEditHost,MasterBarHost,MasterPanel}.tsx`,
      `masters/edit/gridValues.ts`, `masters/state/edit.ts` (+ unit tests): kit `EditBand`, `MasterBar` (Frame off,
      `F` picks nothing), `MasterInspector` (Name, Grid, Same on all sides, Page numbers) over wave 3's `DesignHost`
      on the master's id; `#` chips at the engine's folio boxes; `Done`, Esc, Arrange back to the opener.
- [x] `e2e/polka-master-edit.spec.ts`: E1–E5, E8; rects within 0.5 px of `/uikit/#/full/parent-spreads`; paint
      checks for what is seen.
- **Browser check:** `?ui=polka&testLibrary`, Design, a spread tag's `Edit master A`: `Editing master A` band, the
  master's bar with Frame off, the master's panel; type Columns 5: the master's grid and its spreads move; Ctrl Z
  undoes it; `Done` returns to the whole book.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15), unit tests green,
stryker ≥ 85 on own files; `e2e/polka-master-edit.spec.ts` covers E1–E5 and E8 and passes;
`pnpm test:e2e:changed:quiet` green; the PR body lists each Must with its test, and the proposal.

## Hard nos

No edit to `uikit/**`, `e2e/kit-*`, `design/guides/**`, `design/menu/**`, `design/panel/**`, `src/polka/kitDesign.ts`,
P33a's files (`design/slots/MasterItems.tsx`, `masters/items/**`, `frame/stepWords.ts`, `shortcuts/rows.ts`,
`e2e/polka-master-items.spec.ts`).
