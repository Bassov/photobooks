## Implementation

- [x] 1. `noLibraryChosen` rule and the `readLibrary` guard (`libraryModel.ts`; `libraryModel.test.ts` › noLibraryChosen, readLibrary "lists nothing with no library folder chosen").
- [x] 2. Start "…" `Settings` row off with no folder (`startState.ts`, `StartFrame.tsx`; `StartFrame.test.tsx` › startMenuOff, "M297 …").
- [x] 3. Editor "…" `Settings` row off in the sample trip (`barModel.ts`, `Bar.tsx`; `barModel.test.ts` › moreOff, `Bar.test.tsx` sample trip row).
- [x] 4. Hosting focus: `Cancel` → `Check again`; `Forget key` → first field of either way (`Hosting.tsx`, `SetupHost.tsx`; `Hosting.test.tsx` "M298 …", `SetupHost.test.tsx` id base).
- [x] 5. Unit tests and `e2e/polka-settings-nolib-focus.spec.ts` (4 passed locally).

## Manual test scenarios

1. Fresh profile, Start "…": `Settings` drawn off, pressing it opens nothing, no toast (also after Esc).
2. Folder chosen: Start "…" › `Settings` opens Library with the folder's name.
3. Hosting with a key: `Replace key…` → `Cancel` focuses `Check again`; `Forget key…` → `Forget key` focuses the first field.

manual-qa: problem (harness) — all three "expected editor-shell visible / observed missing": the harness waits for the old editor shell, the polka Start has none. Covered instead by `e2e/polka-settings-nolib-focus.spec.ts` (4 passed): 1 OK (aria-disabled, painted off ink, no Settings, no toast after Esc), 2 OK (Settings shows `Polka`), 3 OK (`Check again` focused; setup token focused). ui-review: pass (kit off row `.pk-mi[data-disabled]`, no new token; focus paths keyboard-checked).
