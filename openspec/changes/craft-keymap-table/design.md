## Decisions

1. `registerKeymap(entries)` returns the removal. One window keydown listener (bubble) lives while anything is registered. Each entry has `chords` (`key` lower-case or `code`; exact Ctrl/⌘ and Shift; never Alt; repeats only with `repeat: true`), `off` (named rules) and `run(event) → acted`. Acting prevents the default.
2. Each rule reads its own source (`isTypingTarget`, `editorKeysSuspended`, `getCropTarget`, the modal / inert / marquee query for `layer-off`) and is checked on its own, not through the `interactionMode` precedence. So a typing target under a dialog still stands down. `crop-off` is reserved: no moved entry uses it yet.
3. Every moved entry uses `EDITOR_SHORTCUT` (`typing-off`, `suspended-off`); the layout cycle adds `layer-off`. Chords are the single key match: `arrangeShortcut` / `layoutCycleKeyDir` go (one entry per action / direction).
4. `keymapConflicts` reports a chord claimed by two entries in one mode (an entry runs in `idle` plus every mode whose rule it lacks).

## Touch-set & Test Plan

| File                                         | Why        |
| -------------------------------------------- | ---------- |
| `src/editor/editorKeymap.ts`                 | new table  |
| `src/editor/installEditorGridKeys.ts`        | entries    |
| `src/editor/installEditorRotateKeys.ts`      | entry      |
| `src/editor/installLayoutCycleKeys.ts`       | entries    |
| `src/editor/frameArrange.ts`                 | entries    |
| `src/editor/installEditorHistoryShortcut.ts` | entries    |
| `src/editor/editorKeymap.test.ts`            | rules/mode |
| `src/editor/frameArrange.test.ts`            | dispatch   |
| `src/editor/installLayoutCycleKeys.test.ts`  | dispatch   |
| `e2e/rulers.spec.ts`                         | text box   |

- Reuse: installer signatures and callers unchanged.
