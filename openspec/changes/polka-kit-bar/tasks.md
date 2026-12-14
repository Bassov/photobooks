## Implementation

- [x] 1. `frame/types.ts` with the frame's types and `undoStep` / `redoStep`; `demo/state.ts` re-exports; import
      paths of `EditorFrame`, `SavingWord`, `SpreadBar`, `barJoins`.
- [x] 2. `TopBar/words.ts` (`pagesWord`), re-exported by `demo/sampleBook.ts` (`TopBarView.test.ts` "pagesWord").
- [x] 3. `ModeSwitch.off`, `SizeButton.isDisabled`, `ShortcutsSheet.rows` (`TopBarView.test.ts` "off",
      "ShortcutsSheet rows").
- [x] 4. `TopBarView.tsx` by props with `off`; `TopBar.tsx` the wrapper over `useBarDemo`, `useWalk`, `useBarJoins`
      (`TopBarView.test.ts` "values", "Shortcuts sheet").

## Manual test scenarios

N/A: no pixel or behaviour change; the kit's top-bar e2e specs run unedited.
