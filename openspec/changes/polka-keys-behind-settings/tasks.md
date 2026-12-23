## Implementation

- [ ] 1. `editorKeysOff()` and the keymap's `suspended-off` rule on it.
- [ ] 2. Settings, Finish and All layouts hold `suspendEditorKeys()` while up; All layouts keeps its own Undo / Redo.
- [ ] 3. Polka listeners outside the keymap ask `editorKeysOff()` (pager, cover / endpaper, masters, crop, frame menu, Replace Esc); each listener and its guard listed in the PR body.
- [ ] 4. `e2e/polka-keys-guard.spec.ts`: marks off; Finish, Preview, All layouts cases.

## Manual test scenarios

1. Select a frame in Design, open Settings, press Delete, close Settings: the frame is still there.
