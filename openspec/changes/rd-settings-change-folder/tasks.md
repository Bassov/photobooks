## Implementation

- [x] 1. `state.ts`: `changeFolder`, `CHANGE_FOLDER` preset, `CHANGED_MS`; scenario `05-change-folder.tsx` (e2e ST05)
- [x] 2. `LibrarySection`: the row and `Books` from the folder; `Change folder…` calls `onChange` (e2e Choose / Cancel)
- [x] 3. `SettingsDemo`: folder state, `ChangeFolderDialog` in a `.pk-start` holder, `StartToasts` + live `ToastRegion`, `Switch back`; CSS (e2e all four)
- [x] 4. `e2e/kit-next-settings-change-folder.spec.ts`: ST05 question, choice, toast (paint), Switch back, clock (4 passed)

## Manual test scenarios

1. `#/full/site-settings?scenario=Change folder` at 1440 × 900: the question on the scrim; Cancel → Polka, focus on `Change folder…`.
2. Open again, `Choose a folder…` → `Albums`, `Pictures / Albums`, `Books` 3, the toast; `Switch back` → Polka, 9.
