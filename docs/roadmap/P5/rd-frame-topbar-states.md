# rd-frame-topbar-states

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-frame-topbar-states
Status: done

## Scope

Redesign program stage `rd-frame`, item R2 (Owner 2026-12-05): the top bar's states in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-frame` (4.3, board `30`) and the Designer spec `rd-frame` (§2 tree, §3 rows SavingWord, Undo/Redo, BookTitle rename, TopBar states, §4.3, §5 A04–A09, §6 R2, §7 R2). Owner decisions D8 (no interface size), D9 and D10. Not here: the "…" menu and the narrow rules (R3), the tray's reading row (R6), the Preview layer (R9).

- [x] `uikit/next/src/frame/`: `SavingWord` (`Saved`, `Unsaved changes`, `Saving…`, the `Not saved` button that brings back the `library-lost` toast, none while the book is made); Undo and Redo with the step's name in a tooltip 12 px under the button (`Undo <step>` + `Ctrl Z`, `Redo <step>` + `Ctrl Shift Z`), off at 28 % with the plain word, `aria-disabled`, still in the Tab order; Making (switch, Undo, Redo, Preview, Finish off; no saving word)
- [x] `BookTitle` renames in place (click, Enter or F2; field 30 tall, inset 1.5 px ink, `--surface`, `flex: 0 1 232px`; Enter and blur keep, Esc and an empty field leave the old title, focus back on the title); a long title ends in an ellipsis 16 px before the switch, whole in its tooltip
- [x] Demo state in `frame/demo/state.ts`: a sample history of five steps (100 at most), the saving cycle (`Unsaved changes` → 1.5 s `Saving…` → `Saved`), making for 6 s then the closing toast; scenarios A04 Making the book, A05 Unsaved changes, A06 Saving, A07 Not saved, A08 Rename, A09 Long title
- [x] `e2e/kit-next-frame-topbar.spec.ts`
- **Browser check:** `/uikit/next/#/feature/editor-chrome-toolbar` at 1440: A04–A09 in the card; Undo / Redo walk the history and their tooltips name the step; the title renames; `Not saved` brings the toast
- **Done when:** `e2e/kit-next-frame-topbar.spec.ts` green on `#/full/editor-chrome-toolbar?scenario=…` at 1440 × 900: the four saving words (mono 12 `--ink-3` 8 px after the size button; `Not saved` 26 tall at x 445.16); Making: five controls disabled, no saving word, after 6 s the frame of A01 and the toast; Undo tooltip `Undo Shuffle on pages 7–8` + cap, 12 px under; off Undo tooltip `Undo`; rename (click, Enter, Esc, empty, blur; field 232 × 30 at x 101); the long title ends in an ellipsis, the left side ends 16 px before the switch, the whole title in the tooltip; `Not saved` brings the toast; sizes ≤ 0.5 px, colours exact; the saving word and the gap before the switch checked by paint; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
