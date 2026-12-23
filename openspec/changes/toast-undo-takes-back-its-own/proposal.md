## Proposal

Task: toast-undo-takes-back-its-own — Bug: Undo in a message takes back another change (scope / Done when / Browser SoT: `.cache/agent/task.md`).

### Scope out

- No new toast look: the kit's toast is unchanged; only when its `Undo` acts and when the toast leaves.
- No spec text: `openspec/specs` is another lane's this round; the behaviour is locked by unit tests and `e2e/polka-toast-undo.spec.ts`.
- Lane files (`CoverPhotoHost.tsx`, `EndpaperScreen.tsx`, `photoActions.ts`, `SheetHost.tsx`): none passes `undoBook` to a toast.

### Delta / Risk

- A book-step toast now leaves as soon as another step follows it (for example a master toast after a change on another spread); before, it stayed with a wrong Undo.
