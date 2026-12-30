## Implementation

- [x] 1. An `aside:` whose `found:` copy is listed is asked about once (`journalRareQuestions.test.ts`: "an aside: record whose move was cut…", "an aside: record of other content…").
- [x] 2. An applied record keeps the current file facts ("a record applied after a slow check keeps the size…").
- [x] 3. No question for a held leave record that is the disk's but for tray photos, nor for a date or orientation read during the check ("a held page-leave record…", "beside a database record…", "a photo whose date and orientation…").
- [x] 4. A removed book never drops a folder name an open page holds ("a book removed in another tab never drops…"; e2e "a book removed in one tab, a second tab open…").
- [x] 5. Broken book text is a damaged record: asked, Discard drops it, no line at each open ("a record of a readable shape with broken book text…").

## Manual test scenarios

1. Two tabs, one per library folder (`Polka`, `Polka two`), the second with a book open and no record; remove a book in the first; edit in the second with the disk held; kill the browser; reopen the second's book: the edit is there, no dialog (e2e `polka-edit-journal.spec.ts`, run in Chromium).
