## Decisions

1. One rule, `noLibraryChosen(snapshot)` in `libraryModel.ts`: no folder bound, none withheld by Chrome, none lost. The ask / lost states keep Settings (kit LS03 / LS04).
2. Start's "…" and the editor's "…" (the sample trip, same no-folder path) pass `off={['settings']}` to the kit bars under that rule: kit `disabledKeys` → `aria-disabled`, `.pk-mi[data-disabled]` ink; no new token.
3. `readLibrary()` lists no books under that rule. Why: the brief asks every caller that reaches the recent-library toast with no folder to be fixed; Settings can still open through Finish's opener and the test seam, and the listing is what raises the toast.
4. Hosting focus as the kit's `demo/hosting.ts`: `Cancel` on a replace → `Check again`; `Forget key` → the first field of the way that opens (`account` for keys, `token` for setup).

## Touch-set & Test Plan

- Files: `src/polka/settings/libraryModel.ts`, `src/polka/start/startState.ts`, `src/polka/start/StartFrame.tsx`, `src/polka/editor/frame/barModel.ts`, `src/polka/editor/frame/Bar.tsx`, `src/polka/settings/sections/Hosting.tsx`, `src/polka/settings/SetupHost.tsx`, their unit tests, `e2e/polka-settings-nolib-focus.spec.ts`.
- Reuse: kit bars' `off` rows; `useStepFocus`.
- Tests: unit for the rule, the guard, both rows off, both focus moves. e2e: fresh profile row off (paint + `aria-disabled`), no toast after Esc; folder chosen opens Settings; Hosting focus after `Cancel` / `Forget key`.
