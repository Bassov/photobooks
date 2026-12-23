## Decisions

1. `isTypingTarget(el, event?)`: text fields, `textarea`, native `select`, `contenteditable` and an open Select list (`[data-trigger="Select"]`) keep every key. A closed Select trigger (`[aria-haspopup="listbox"]`) asks `selectOwnsKey(event)`: printable keys and Arrow*, Home, End, Enter, Escape, Tab without Ctrl/Cmd are its own; a clipboard event is the editor's; no event (a target alone, a pointer event) keeps the #1450 answer (typing).
2. Every key-event caller passes its event; `frameClipboard.canvasTarget` and `MenuHost.onTable` take the event; `interactionMode(target, event?)` forwards it.

## Touch-set & Test Plan

| File                                        | Why                                                          |
| ------------------------------------------- | ------------------------------------------------------------ |
| `src/editor/isTypingTarget.ts`              | key table, event-aware trigger rule                          |
| `src/editor/isTypingTarget.test.ts`         | key table unit tests                                         |
| `src/editor/editorKeymap.ts`                | pass the event                                               |
| `src/editor/interactionMode.ts`             | pass the event                                               |
| `src/editor/frameClipboard.ts`              | pass the event                                               |
| `src/editor/EditorTopBar.tsx`               | pass the event                                               |
| `src/editor/cropGesture.ts`                 | pass the event                                               |
| `src/editor/frameHandleGesture.ts`          | pass the event                                               |
| `src/editor/galleryDrop.ts`                 | pass the event                                               |
| `src/editor/usePasteboardCamera.ts`         | pass the event                                               |
| `src/polka/editor/design/menu/MenuHost.tsx` | pass the event                                               |
| `src/polka/editor/design/photo/cropKeys.ts` | pass the event                                               |
| `src/polka/editor/layouts/SheetHost.tsx`    | pass the event                                               |
| `src/polka/shortcuts/sheet.ts`              | pass the event                                               |
| `e2e/polka-select-shortcuts.spec.ts`        | Ctrl Z / Shift Z / S after a pick in Design, Settings, cover |

- Reuse: `polkaBookSettings` / `polkaSaving` fixtures.
- Tests: unit key table (fails on the old code); e2e new spec + `polka-select-keys` + `polka-master-section` T11.
