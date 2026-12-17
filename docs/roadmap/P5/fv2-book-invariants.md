# fv2-book-invariants

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fv2-book-invariants
Status: done

## Scope

- [ ] Invariant unit tests (factory plan v2, FV2-8 first half): an operation on book A of a two-book library never
      touches book B. Covers save (incl. autosave / save shortcut path), import of photos into a book, and publish /
      site export of a book, on the in-memory storage and the FSA storage over the in-memory directory fake. Each
      asserts every file / record of book B is byte-identical before and after, and no new file appears in B's folder.
- [ ] One shared test helper that snapshots a book's files; reuse existing fakes, no new test framework.
- [ ] A failing invariant is a real defect: fix it here when ≤3 source files, else `it.fails` with the defect named
      and listed in the PR body under "Defects found".
- Out: "book.json holds only own files" (book.json file-name leak) waits for the end of the redesign.
- **Done when:** ≥3 invariant tests (save, import, publish/export), each on a 2-book library, each asserting book B
  unchanged byte for byte; a local mutation (write into B on purpose) turns a test red; typecheck + unit green.
- **Browser check:** N/A (tests only, no UI change).
