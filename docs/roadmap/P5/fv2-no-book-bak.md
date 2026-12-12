# fv2-no-book-bak

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item fv2-no-book-bak
Status: done

## Scope

Factory plan v2, item 2, Owner decision 1 (2026-12-12): «book.json.bak больше не писать». The product never writes `book.json.bak` again.

- [ ] `src/project/fsa/layout.ts`: `writeBookJson` no longer rotates the previous `book.json` to `book.json.bak`; the `BOOK_JSON_BAK` constant and the `rotateBak` option go; callers in `src/project/fsa/fsaLibraryStorage.ts` follow.
- [ ] Tests: `src/project/fsa/layout.test.ts` and `src/project/fsaLibraryStorage.test.ts` drop the `.bak` expectations; a regression test "save of an existing book writes no book.json.bak" fails on the old code and passes after the fix.
- [ ] `openspec/specs/library-storage/spec.md` drops the `.bak` wording and scenario; `docs/future-architecture.md` drops the `.bak` layout line and rotation note.
- [ ] Old `.bak` files already on disk stay untouched (no deletion, no migration).
- **Browser check:** none (storage adapter only; no UI change).

## Done when

- `git grep -n 'book.json.bak\|BOOK_JSON_BAK' src` finds no write path.
- The regression test passes and failed before the fix; typecheck + unit green.
