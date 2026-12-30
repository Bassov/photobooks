## Implementation

- [x] 1. One set-aside kind `found:`; an `aside:` value is read once and moved (`journalOneKind.test.ts` "a value an older build set aside under aside:").
- [x] 2. One listing of a book's records in both stores under every folder name (`recordsOf`/`foundOf` in `editJournal.ts`), used by open, rename, duplicate and remove; a moved folder's leave record is found ("the page-leave record of a moved folder is found").
- [x] 3. Another version's record is never deleted before it is moved ("a leave record of another version …", "a shelf rename leaves a leave record of another version where it is").
- [x] 4. Edits that cannot be set aside: one status line `EDITS_KEPT_HERE` ("a disk that moved on, a database too full …").
- [x] 5. No needless question after a re-grant and a crash, after a placed photo was measured, for a held leave record that differs only by tray photos (`describe('… asks no needless question')`).
- [x] 6. A damaged `found:` record is asked about: Keep keeps it, Discard drops it ("a damaged record under found: …").
- [x] 7. Removing a book drops answers about its records and unused folder names ("a removed book takes the answers …").

## Manual test scenarios

1. Crash during a folder read, reopen: the edit comes back, no question.
2. The library folder picked again under another name, reopen: the book opens as on disk, the old name's record is asked about.
