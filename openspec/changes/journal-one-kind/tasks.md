## Implementation

- [x] 1. One set-aside kind `found:`; an `aside:` value is read once and moved (`journalOneKind.test.ts` "a value an older build set aside under aside:").
- [x] 2. One listing of a book's records in both stores under every folder name (`recordsOf`/`foundOf` in `editJournal.ts`), used by open, rename, duplicate and remove; a moved folder's leave record is found (`journalOneKind.test.ts` "the page-leave record of a moved folder is found"; `e2e/polka-edit-journal.spec.ts` "the library folder picked again under another name").
- [x] 3. Another version's record is never deleted before it is moved (`journalOneKind.test.ts` "a leave record of another version …", "a shelf rename never writes over a database value of another version").
- [x] 4. Edits that cannot be set aside: one status line `EDITS_KEPT_HERE` (`journalOneKind.test.ts` "a disk that moved on, a database too full …").
- [x] 5. No needless question after a re-grant and a crash, after a placed photo was measured, for a held leave record that differs only by tray photos (`journalOneKind.test.ts` "… asks no needless question").
- [x] 6. A damaged `found:` record is asked about: Keep keeps it, Discard drops it (`journalOneKind.test.ts` "a damaged record under found: …"; `JournalQuestion.test.tsx`).
- [x] 7. Removing a book drops answers about its records and unused folder names (`journalOneKind.test.ts` "a removed book takes the answers …", "removing a book in the session …").

## Manual test scenarios

1. Crash during a folder read, reopen (`e2e/polka-edit-journal.spec.ts` "the process killed right after an edit in the middle of a read of 1,000 photos"): library `Polka`, book from a 1,000-photo folder held after 4 batches, disk writes held, title set to "Edited mid-read", renderer SIGKILLed, a new page opens the book. Seen: the editor shows "Edited mid-read" with no dialog, and the read goes on (screenshot `walk-1-crash-read.png`).
2. A library folder picked again under another name, reopen (same spec, "the library folder picked again under another name after a crash"): edit "Edited here" journaled with the disk held, renderer killed, `Polka` copied to `Polka copy`, the copy chosen as the library, the book opened. Seen: the book opens as on disk ("Trip"), the dialog "Newer edits found in this browser" asks with focus on Keep as a copy, and the disk is untouched (screenshot `walk-2-repick.png`).
