## Proposal

Roadmap: `docs/roadmap/P5/craft-keymap-table.md` (scope / Done when / Browser SoT).

### Scope out

- Gesture starters, `installEditorSaveShortcut` and `frameClipboard` (6-file cap; follow-up).
- No spec delta: every shortcut keeps its keys and effect.

### Delta / Risk

- The moved shortcuts now also stand down under `suspendEditorKeys`. Site Preview already stops these keys at document capture, so nothing visible changes.
