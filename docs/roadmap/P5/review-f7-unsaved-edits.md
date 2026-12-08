# review-f7-unsaved-edits

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item review-f7-unsaved-edits
Status: done

## Scope

Outside code review, finding 7 (verifier's narrowing): closing or reloading the tab loses the last edits; text being typed is not in the book; Ctrl+S from the text box opens the browser's save dialog.

- [ ] Ctrl/Cmd+S reaches the save handler from the text box (capture phase) and saves the typed draft.
- [ ] Hiding or closing the page puts the open text box's draft into the book and starts the save at once; a synchronous leave copy in `localStorage` keeps edits the async library write cannot finish, and the next open of that book saves it.
- [ ] Closing asks first only while edits could still be lost (no leave copy, or the last save failed).
- **Browser check:** type into a text frame, reload within 1 s: the text is in the book and in `book.json`; Ctrl+S in the text box reaches "saved" with the text in `book.json`; an edit right before reload survives it.

## Done when

- e2e `e2e/unsaved-edits.spec.ts`: typed text survives a reload within 1 s (fails on main); Ctrl+S in the text box saves (indicator saved, `book.json` has the text); an edit right before reload survives it.
