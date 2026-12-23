## Implementation

- [x] 1. `editorKeysOff()` and the keymap's `suspended-off` rule on it. (`src/editor/editorKeysGate.test.ts`, `src/editor/editorKeymap.test.ts`)
- [x] 2. Settings, Finish and All layouts hold `suspendEditorKeys()` while up; All layouts keeps its own Undo / Redo. (`SettingsScreen.test.tsx`, `FinishHost.test.tsx`, `SheetHost.test.tsx`)
- [x] 3. Polka listeners outside the keymap ask `editorKeysOff()` (pager, cover / endpaper, masters, crop, frame menu, Replace Esc); each listener and its guard listed in the PR body. (`src/polka/editor/spread/SpreadHost.test.tsx`, `src/polka/cover/walk.test.ts`, `src/polka/editor/masters/items/ItemsLayer.test.tsx`, commit 1039e435)
- [x] 4. `e2e/polka-keys-guard.spec.ts`: marks off; Finish, Preview, All layouts cases. (13 passed; the guard removed, 10 of 12 failed)

## Manual test scenarios

1. Select a frame in Design, open Settings, press Delete, close Settings: the frame is still there.

- problem (harness): `pnpm agent manual-qa` stops at the welcome screen (`start-session` click intercepted), the editor is never reached; not a product finding.
- OK (e2e stand-in): `e2e/polka-keys-guard.spec.ts` "Settings over Design: Delete pressed, Settings closed, the picked frame is still drawn where it was": the book is unchanged and the middle of C's box hits C's frame.
