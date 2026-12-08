## Decisions

1. Ctrl/Cmd+S listens in the window capture phase (the text box stops bubbling) and runs `flushTextEdit()` then `saveBookNow()`.
2. `flushTextEdit()` writes the open draft as `editText` and stays editing; the later commit reuses its history key (one undo step). Typing writes nothing.
3. `beforeunload` / `pagehide` / hidden flush the draft and call `saveBeforePageLeave()`: while unsaved it writes a leave copy (`photobooks:leave-copy:<bookId>`) and starts the save once per edit generation.
4. `onBookActivated` (every open path) applies a valid copy as a dirty edit; a save from the copy's generation on clears it.
5. `beforeunload` asks only when no copy was kept or the save failed. Locked-elsewhere books keep no copy.
6. Security: same-origin `localStorage`, read through `parseBook`; invalid or foreign copies are dropped; no network or worker path.

## Touch-set & Test Plan

| File                                                  | Why                             |
| ----------------------------------------------------- | ------------------------------- |
| `src/editor/installEditorSaveShortcut.ts`             | capture Ctrl+S; leave listeners |
| `src/editor/textEditStore.ts`                         | `flushTextEdit`                 |
| `src/editor/projectSession.ts`                        | leave save, recovery, clear     |
| `src/editor/session/leaveCopy.ts`                     | copy read/write/clear           |
| `src/editor/session/browserProjectSessionPlatform.ts` | `localStorage` dep              |
| `src/editor/EditorTopBar.tsx`                         | install leave listeners         |
| `e2e/unsaved-edits.spec.ts`                           | Done-when                       |

- Unit: `leaveCopy`, `textEditStore`, `installEditorSaveShortcut`, `projectSession` (page leave). e2e above.
