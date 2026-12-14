# polka-editor-frame

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-editor-frame
Status: done

## Scope

P09a of `rd-prod-w2` (spec §1, §2 table of unbuilt places, §4 tree, slots and shared stores, §6 P09a and the bar
table, §13; plus the "For the orchestrator" additions of `rd-prod-w5` and `rd-prod-w6`). Lane `frame`, after K1
(#1150). UI ref `uikit#/feature/editor-chrome-toolbar`. D8 override (Owner 2026-12-05): the new tree has no
interface size; Must E9 (150 %) does not apply. Off limits: `uikit/**`, `src/polka/kitFrame.ts`,
`src/polka/kitBook.ts`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json` (a needed line goes
in the PR body), `src/editor/projectSession.ts`, `src/editor/session/**`, `src/polka/start/**`,
`src/core/model/schema.ts`, `src/core/cover*`, `src/polka/plan/**`, `src/editor/finish/**`,
`src/editor/hosting/**`. Today's rename / undo / save paths are called, not changed.

- [ ] `src/polka/screens/editor.tsx` mounts `src/polka/editor/EditorScreen.tsx` (kit `EditorFrame`: bar, table,
      tray slot).
- [ ] `editor/frame/Bar.tsx` + `frame/barModel.ts` per the §6 bar table: `Books` (leave the book, saved first),
      Title rename (`BookTitle`, trimmed, empty or unchanged keeps, `Untitled book`), size button off until P37,
      Saving word (none for the sample trip), Undo / Redo (off with no step), `Design` off, Preview / Finish /
      "…" rows per §2; keys Ctrl Z / Ctrl Shift Z / Ctrl S through today's installers.
- [ ] `editor/frame/stepWords.ts`: one word per undoable op type (the kit's word where a kit scenario names the
      step, else today's `opLabel`), with a unit test that fails on an undoable op type with no word; the cover
      ops merged on main get their words here.
- [ ] Shared stores, API fixed here: `state/view.ts` (`view`, `spreadId`, `open`, `back`, `pickedFrame`; views
      `cover`, `endpaper` with `openCover()`, `openEndpaper(side)`), `state/toasts.ts` (keyed, a new toast replaces
      the standing one, `Undo` action; a mark tick or triangle, a second line, an action with its own word, a toast
      that stays until taken away), `state/carry.ts` + `state/replace.ts` (API only).
- [ ] Stand-ins that draw nothing: `slots/Tray.tsx`, `slots/Plan.tsx`, `slots/Spread.tsx`, `slots/Sheet.tsx` +
      `layouts/useLayoutsBar.ts`, `slots/Making.tsx`, `slots/Shortcuts.tsx`, `missing/reviewSlot.tsx`,
      `slots/Cover.tsx`, `slots/Endpaper.tsx`, `slots/BookSettings.tsx`; the size button's `onSize` opens the
      BookSettings slot.
- [ ] `src/polka/NotRebuilt.*` removed if no surface uses it.
- [ ] `e2e/polka-editor-bar.spec.ts`: Musts E1 (bar parts and order), E3 (rename; long title ellipsis + tooltip),
      E4 (an edit, Undo's tooltip names the step, Ctrl Z undoes, Redo names it), each against
      `/uikit/#/full/editor-chrome-toolbar?scenario=<name>&still=1` (rects and computed type within 0.5 px, same
      words). E2, E5–E8, E10 belong to P09b.
- **Browser check:** `?ui=polka` opens a book into the new editor screen with the kit's bar; rename, edit, Undo /
  Redo tooltips and keys work; the old editor (no `?ui=polka`) is unchanged.

## Done when

- `?ui=polka` opens a book into the new editor screen with the kit's bar; E1, E3, E4 pass; the step-word test is
  green; `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the old editor unchanged.
