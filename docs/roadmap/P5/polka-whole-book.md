# polka-whole-book

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-whole-book
Status: done

## Scope

P11b of `rd-prod-w2` (spec §7 P11b paragraph and Musts B1–B4, B7; lane `plan`, P11a → P11b → P11c). UI ref
`uikit#/feature/spread-list-panel`. After K3 (kit `Plan`), P09p (`Paper`), P09a (`EditorScreen`, slots,
`state/view.ts`), P05 (`start/TileCover`), P11a (`plan/planModel.ts`, `planWindow.ts`). D8 override (Owner
2026-12-05): no interface size; no 125/150 % checks. Off limits: `uikit/**`, `src/polka/editor/EditorScreen.*`,
`editor/frame/**`, `editor/paper/**`, `src/render/SpreadView.*`, `src/polka/start/**`, `src/polka/screens/**`,
`src/core/**`, `src/editor/session/**`, `projectSession.ts`, `check-polka-tree.mjs`, `knip.json`,
`.dependency-cruiser.cjs`, `src/polka/README.md`.

- [ ] `src/polka/editor/slots/Plan.tsx` replaces the stand-in; `src/polka/plan/PlanHost.tsx`: the kit's `Plan` over
      `planCells`; `paper` = `Paper` in `thumb` form; `cover` = `TileCover` front; `endpaper` = its photo in the
      kit's `Picture`, else its paper. Cover and endpaper cells do not open yet (P34, P36); a spread opens with
      `view.open(id)`. Masters `above` / `tag`: none (no `slots/Masters.tsx` on main).
- [ ] `src/polka/plan/spreadActions.ts`: the "…" menu rows → `addSpread`, `duplicateSpread`, `removeSpread`; a row the
      engine refuses is off; a toast with `Undo` → `undoBook`.
- [ ] `src/polka/plan/planKeys.ts`: the kit's `useBookKeys` on the store: arrows, Enter opens, Del, Alt ↑ ↓ →
      `moveSpread` by `altArrowTarget`.
- [ ] `src/polka/kitBook.ts`: door lines only, for kit parts imported that it lacks.
- [ ] `e2e/polka-whole-book.spec.ts`: B1–B4, B7 against the kit's full page (`?scenario=<name>&still=1`), rects
      within 0.5 px, same words; B8 (the four `spread-list-panel` behaviours) for the new screen.
- **Browser check:** `?ui=polka` editor, whole book: real spreads, cover, endpapers; "…" Delete → toast → Undo; keys.

## Done when

- `?ui=polka` editor's whole-book view shows the kit's Plan with real spreads, cover, endpapers; menu actions and
  keys work with Undo; P11b Musts pass in `e2e/polka-whole-book.spec.ts`.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; old editor (no `?ui=polka`) unchanged.
