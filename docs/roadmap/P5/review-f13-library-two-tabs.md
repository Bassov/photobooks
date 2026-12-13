# review-f13-library-two-tabs

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item review-f13-library-two-tabs
Status: done

## Scope

Code review, finding 13: with the app open in two tabs on the same library (different books), saving a template, a print preset or site settings in one tab silently deletes the one saved in the other, because each store writes its whole in-memory list into `library.json` and never refreshes it. After this item no tab loses another tab's library change.

- [ ] An e2e opens two tabs on one library (book A in tab 1, book B in tab 2); tab 1 saves template "T1", tab 2 saves "T2", reload → both present. Same for one print preset and one site-settings field. The 3 cases fail on main and pass after (numbers in the PR body).
- [ ] A field-store write applies its change (add / replace / remove one entry) to the field as read fresh from `library.json`, not the tab's stale whole list; `updateLibrary` (read-then-write) runs under one `navigator.locks` lock per library so two tabs do not interleave inside it.
- [ ] The other tab learns of the change and refreshes its list without a reload.
- [ ] Every other writer of `library.json` (`freezeForExport` publish status, library create) goes through the same locked read-modify-write: writers not under the lock N before → 0 after; the PR body lists each caller.
- [ ] A lint rule or gate that stops the class (whole `LibraryMeta` written from memory), or the PR says why none.
- **Browser check:** the new e2e `e2e/library-two-tabs.spec.ts` (two pages in one context on the OPFS test library).
