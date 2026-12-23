## Decisions

1. Cause: caption, cover title / back / spine, book title and master name keep their draft in the field's own state and write the book only on Enter or blur; the leave flush (`installEditorLeaveSave`) sees only `textEditStore`'s overlay draft. Fix in one shared store, `typingDraft`: a field hands each keystroke's write to its draft; the newest runs 500 ms after the last key, at once on leave (page hide / close / Ctrl S via `flushTyping`) and on unmount (page left). Text frames on Design already write per input: unchanged.
2. Undo: a field's writes while typing and its kept text share one history key (caption, cover, master name: a key per typing; title: `setTitle`'s own coalesce). Esc after a write takes the step back (`discardStep`); the title, written through `renameBookInLibrary`, goes back by a rename to the opening title.
3. Save word: `savingState` reads `isTypingWaiting()`; `Unsaved changes` while a draft waits. A state flip only on start/end of waiting: no per-key render of the bar (no typing latency).
4. Kit: optional `onDraft` on `CaptionField`, `BookTitle` (`onTitleDraft` on `TopBarView`); kit looks unchanged.

## Touch-set & Test Plan

| File                                                 | Why                                                     |
| ---------------------------------------------------- | ------------------------------------------------------- |
| `src/editor/typingDraft.ts`                          | shared waiting-text store + hook                        |
| `src/editor/typingDraft.test.ts`                     | unit                                                    |
| `src/editor/installEditorSaveShortcut.ts`            | leave / Ctrl S flush drafts                             |
| `src/editor/installEditorSaveShortcut.test.ts`       | unit                                                    |
| `src/polka/editor/spread/CaptionHost.tsx`            | caption draft                                           |
| `src/polka/editor/spread/photoActions.ts`            | `captionPhoto` takes the key (minimal hunk, #1454 file) |
| `src/polka/editor/spread/SpreadHost.test.tsx`        | caption unit                                            |
| `src/polka/cover/useCoverText.ts`                    | cover draft                                             |
| `src/polka/cover/useCoverText.test.ts`               | unit                                                    |
| `src/polka/editor/frame/Bar.tsx`                     | title draft, save word                                  |
| `src/polka/editor/frame/Bar.test.tsx`                | unit                                                    |
| `src/polka/editor/frame/barModel.ts`                 | `typing` in `savingState`                               |
| `src/polka/editor/frame/barModel.test.ts`            | unit                                                    |
| `src/polka/editor/masters/edit/MasterPanel.tsx`      | master name draft                                       |
| `src/polka/editor/masters/edit/MasterPanel.test.tsx` | unit                                                    |
| `src/polka/editor/masters/rowActions.ts`             | `renameMaster` key                                      |
| `uikit/src/book/CaptionField/CaptionField.tsx`       | `onDraft`                                               |
| `uikit/src/frame/BookTitle/BookTitle.tsx`            | `onDraft`, Esc back                                     |
| `uikit/src/frame/TopBar/TopBarView.tsx`              | `onTitleDraft`                                          |
| `e2e/polka-typed-text-kept.spec.ts`                  | the item's steps: caption + title kept on reload        |

- Tests: unit per file above; e2e does the item's steps; `polka-text-perf` re-run.
