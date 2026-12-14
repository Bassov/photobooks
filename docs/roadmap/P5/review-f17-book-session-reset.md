# review-f17-book-session-reset

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f17-book-session-reset
Status: done

## Scope

Review finding 17: per-book editor state outlived its book; book switch / close reset the book store by hand and left the other per-book stores (selection, text edit, camera, import errors, relink status, filmstrip focus) holding the old book's state.

- [x] One per-book reset entry (`src/editor/session/openBookState.ts`): stores register their reset, `resetOpenBookState()` runs them and then replaces the book store; every book open / switch / create / close path in `projectSession.ts` calls only it.
- [x] The stores found leaking register with it; `resetBookStore` no longer reads as the switch entry.
- **Done when:** a unit test that fails on main (open A, set state in each leaking store, open B / close A → none of A's state) is green; a unit test shows a registered store reset by a switch and by close; `e2e/open-save*`, `e2e/library*`, `e2e/photo-id-reopen-rescan*` pass unedited; ≤ 6 product source files.
- **Browser check:** none (no UI change); e2e above.
- **Hard nos:** no per-book session object redesign (craft-session-state); no `src/polka/**`, `src/editor/session/libraryActivation.ts`, `src/editor/session/bookLockController.ts`, `uikit/**`.
