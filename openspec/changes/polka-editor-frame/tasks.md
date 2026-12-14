## Implementation

- [ ] 1. `state/view.ts`, `state/toasts.ts`, `state/carry.ts`, `state/replace.ts` + unit tests.
- [ ] 2. `frame/stepWords.ts` + test (fails on an undoable op type with no word); `frame/barModel.ts` + test.
- [ ] 3. `frame/Bar.tsx` (kit `TopBarView`, today's paths and key installers) + test.
- [ ] 4. Stand-in slots (`slots/*`, `layouts/useLayoutsBar.ts`, `missing/reviewSlot.tsx`).
- [ ] 5. `EditorScreen.tsx` + `editor.css`; `screens/editor.tsx` mounts it + test.
- [ ] 6. `NotRebuilt.*` removed; root rules in `root.css`; `polka-ui-switch` S4–S7 on the bar.
- [ ] 7. `e2e/polka-editor-bar.spec.ts`: E1, E3, E4 against the kit's scenarios.

## Manual test scenarios

1. `?ui=polka&testLibrary`: the editor opens with the kit's bar; `‹ Books` returns to Start.
2. Rename the title (Enter), hover Undo (`Undo Rename the book`), Ctrl Z, hover Redo, Ctrl Shift Z.
3. No `?ui=polka`: the old editor is unchanged.
