# rd-start-search

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-start-search
Status: done

## Scope

rd-start S4 (Spec `shared/design/rd-start/spec.md` §3 `BooksHead`, `NoMatch`; §4.2 Search; §5 B07, B08; §6 S4). Kit only, `uikit/next/src/start/`.

- [ ] The search on Start narrows the books on every keystroke by title, case-blind, keeping the sort's order; × and Esc clear it.
- [ ] `NoMatch` (F7 `EmptyState`) at the first book's place (title at 104, 178.59 ≤ 0.5 px) with `Clear the search`, which clears and returns the focus to the field; the one-book line.
- [ ] Scenarios B07 `Search`, B08 `Search: no match` as files in `start/scenarios/recents-home/` (no manifest edit).
- [ ] `e2e/kit-next-start-search.spec.ts` green (NoMatch checked by paint once); existing `e2e/kit-next-*.spec.ts` stay green; old kit `uikit/src/**` untouched.
- **Browser check:** `#/full/recents-home?scenario=Search` and `?scenario=Search: no match` at 1440 × 900.
