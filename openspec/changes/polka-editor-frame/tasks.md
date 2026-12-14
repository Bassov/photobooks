## Implementation

- [x] 1. `state/view.ts`, `state/toasts.ts`, `state/carry.ts`, `state/replace.ts` + unit tests. (ec19ac67, 4343fe2d; `state/*.test.ts`)
- [x] 2. `frame/stepWords.ts` + test (fails on an undoable op type with no word); `frame/barModel.ts` + test. (ec19ac67; `stepWords.test.ts`, `barModel.test.ts`)
- [x] 3. `frame/Bar.tsx` (kit `TopBarView`, today's paths and key installers) + test. (ec19ac67; `Bar.test.tsx`)
- [x] 4. Stand-in slots (`slots/*`, `layouts/useLayoutsBar.ts`, `missing/reviewSlot.tsx`). (ec19ac67)
- [x] 5. `EditorScreen.tsx` + `editor.css`; `screens/editor.tsx` mounts it + test. (ec19ac67; `EditorScreen.test.tsx`, `screens/editor.test.tsx`)
- [x] 6. `NotRebuilt.*` removed; root rules in `root.css`; `polka-ui-switch` S4–S7 on the bar. (ec19ac67; `e2e/polka-ui-switch.spec.ts` 9/9)
- [x] 7. `e2e/polka-editor-bar.spec.ts`: E1, E3, E4 against the kit's scenarios. (ec19ac67; 3/3)

## Manual test scenarios

1. `?ui=polka&testLibrary`: the editor opens with the kit's bar; `‹ Books` returns to Start.
2. Rename the title (Enter), hover Undo (`Undo Rename the book`), Ctrl Z, hover Redo, Ctrl Shift Z.
3. No `?ui=polka`: the old editor is unchanged.

- problem (harness entry, not reached): `pnpm agent manual-qa` clicks `start-session` on the old welcome; never reaches `?ui=polka`.
- OK 1 (e2e substitute): `polka-ui-switch` S6/S8, the bar at 0,0 1920×56 and the frame fills the window; `polka-editor-bar` E1 Books / Whole book parity.
- OK 2 (e2e substitute): `polka-editor-bar` E3 rename + E4 Undo/Redo tooltips, Ctrl Z, Ctrl Shift Z.
- OK 3 (e2e substitute): `polka-ui-switch` S1–S3 default old tree.
- ui-review: OK, kit parts only, `editor.css` is layout only; focus and keyboard paths in E3/E4; no findings.
