## Decisions

1. Cause: caption, cover texts, book title and master name write the book only on Enter or blur; the leave flush sees only the overlay draft. Fix: one store, `typingDraft` — the newest keystroke's write runs 500 ms after the last key, at once on leave (`flushTyping`) and on unmount. Design text frames already write per input.
2. Undo: writes while typing and the kept text share one history key; Esc after a write runs `discardStep`. The title has no own key (`renameBookInLibrary`, `setTitle` coalesce): Esc renames back to the opening title.
3. Save word: `savingState` reads `isTypingWaiting()`; the store emits only when waiting starts or ends, so the bar does not render per key. Typing-latency gate: `polka-text-perf`.
4. Kit: optional `onDraft` on `CaptionField` and `BookTitle` (`onTitleDraft` on `TopBarView`); no look change.

## Touch-set & Test Plan

| File                                                 | Why                             |
| ---------------------------------------------------- | ------------------------------- |
| `src/editor/typingDraft.ts`                          | store + hook                    |
| `src/editor/typingDraft.test.ts`                     | unit                            |
| `src/editor/installEditorSaveShortcut.ts`            | flush drafts                    |
| `src/editor/installEditorSaveShortcut.test.ts`       | unit                            |
| `src/polka/editor/spread/CaptionHost.tsx`            | caption                         |
| `src/polka/editor/spread/photoActions.ts`            | key param (#1454 file, minimal) |
| `src/polka/editor/spread/SpreadHost.test.tsx`        | unit                            |
| `src/polka/cover/useCoverText.ts`                    | cover                           |
| `src/polka/cover/useCoverText.test.ts`               | unit                            |
| `src/polka/editor/frame/Bar.tsx`                     | title, word                     |
| `src/polka/editor/frame/Bar.test.tsx`                | unit                            |
| `src/polka/editor/frame/barModel.ts`                 | `typing`                        |
| `src/polka/editor/frame/barModel.test.ts`            | unit                            |
| `src/polka/editor/masters/edit/MasterPanel.tsx`      | master name                     |
| `src/polka/editor/masters/edit/MasterPanel.test.tsx` | unit                            |
| `src/polka/editor/masters/rowActions.ts`             | key param                       |
| `uikit/src/book/CaptionField/CaptionField.tsx`       | `onDraft`                       |
| `uikit/src/frame/BookTitle/BookTitle.tsx`            | `onDraft`                       |
| `uikit/src/frame/TopBar/TopBarView.tsx`              | `onTitleDraft`                  |
| `e2e/polka-typed-text-kept.spec.ts`                  | item steps                      |

- Tests: unit per file; e2e the item's steps (caption, title); `polka-text-perf`.
