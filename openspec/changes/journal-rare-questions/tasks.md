## Implementation

- [x] 1. An `aside:` whose `found:` copy is listed is asked about once: `src/editor/session/journalRareQuestions.test.ts` ("an aside: record whose move was cut…", "an aside: record of other content…"), d3470873e.
- [x] 2. An applied record keeps the current file facts: `src/editor/session/journalRareQuestions.test.ts` ("a record applied after a slow check keeps the size…"), d3470873e.
- [x] 3. No question for a held leave record that is the disk's but for tray photos, nor for a date or orientation read during the check: `src/editor/session/journalRareQuestions.test.ts` ("a held page-leave record…", "beside a database record…", "a photo whose date and orientation…"), d3470873e.
- [x] 4. A removed book never drops a folder name an open page holds: `src/editor/session/journalRareQuestions.test.ts` ("a book removed in another tab never drops…"), `e2e/polka-edit-journal.spec.ts` ("a book removed in one tab, a second tab open…"), d3470873e.
- [x] 5. Broken book text is a damaged record, asked about, Discard drops it, no line at each open: `src/editor/session/journalRareQuestions.test.ts` ("a record of a readable shape with broken book text…"), d3470873e.

## Manual test scenarios

1. Two tabs, one per library folder (`Polka`, `Polka two`), the second with a book open and no record; remove a book in the first; edit in the second with the disk held; kill the browser; reopen the second's book: the edit is there, no dialog (e2e `polka-edit-journal.spec.ts`, run in Chromium; failed on 6a474cd at the folder-name check: 1 name left of 2).
