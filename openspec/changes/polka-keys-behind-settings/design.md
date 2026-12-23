## Decisions

1. One guard `editorKeysOff()` (`editorKeysGate.ts`): a held `suspendEditorKeys()` or an `[aria-modal="true"]` layer; read on keydown only.
2. The keymap's `suspended-off` rule asks it (every `EDITOR_SHORTCUT` entry).
3. Settings, Finish and All layouts hold the suspension while up.
4. Polka listeners off the keymap that change the book or view ask it first.
5. All layouts runs Undo / Redo heard from inside `.pk-lsheet`.
6. Gesture-scoped and element-scoped listeners stay: they cannot fire under a covering screen.

## Touch-set & Test Plan

| File                                                  | Why           |
| ----------------------------------------------------- | ------------- |
| `src/editor/editorKeysGate.ts`                        | guard         |
| `src/editor/editorKeysGate.test.ts`                   | test          |
| `src/editor/editorKeymap.ts`                          | rule          |
| `src/editor/editorKeymap.test.ts`                     | test          |
| `src/polka/settings/SettingsScreen.tsx`               | suspend       |
| `src/polka/settings/SettingsScreen.test.tsx`          | test          |
| `src/polka/finish/FinishHost.tsx`                     | suspend       |
| `src/polka/finish/FinishHost.test.tsx`                | test          |
| `src/polka/editor/layouts/SheetHost.tsx`              | suspend, undo |
| `src/polka/editor/layouts/SheetHost.test.tsx`         | test          |
| `src/polka/editor/spread/usePick.ts`                  | guard         |
| `src/polka/editor/spread/SpreadHost.test.tsx`         | test          |
| `src/polka/cover/walk.ts`                             | guard         |
| `src/polka/cover/walk.test.ts`                        | test          |
| `src/polka/cover/useCoverPhoto.ts`                    | guard         |
| `src/polka/cover/useCoverPhoto.test.ts`               | test          |
| `src/polka/cover/useEndpaperPhoto.ts`                 | guard         |
| `src/polka/cover/useEndpaperPhoto.test.ts`            | test          |
| `src/polka/editor/masters/items/ItemsLayer.tsx`       | guard         |
| `src/polka/editor/masters/items/ItemsLayer.test.tsx`  | test          |
| `src/polka/editor/masters/edit/leave.ts`              | guard         |
| `src/polka/editor/masters/edit/leave.test.ts`         | test          |
| `src/polka/editor/design/photo/cropKeys.ts`           | guard         |
| `src/polka/editor/design/photo/CropInDesign.test.tsx` | test          |
| `src/polka/editor/design/menu/MenuHost.tsx`           | guard         |
| `src/polka/editor/design/menu/MenuHost.test.tsx`      | test          |
| `src/polka/editor/design/photo/usePlace.ts`           | guard         |
| `src/polka/editor/design/photo/usePlace.test.tsx`     | test          |
| `e2e/polka-keys-guard.spec.ts`                        | e2e           |

- Reuse: `suspendEditorKeys`, `EDITOR_SHORTCUT`.
- Tests: a unit case per guard; e2e reads the book under each covering screen.
