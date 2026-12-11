# demo-book-demo

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-book-demo
Status: done

Item B10 of stage `rd-demo-book` (Designer Spec `shared/design/rd-demo-book/spec.md`, hand-off `rd-demo-book.md`, Q-42). Kit only, new tree (`uikit/next/src`). Stacks on B1 `demo-book-data` and B2 `demo-book-flip`; the whole-suite gate waits for B11.

## Scope

- [ ] `uikit/next/src/demo/say.ts`: `photos`, `drop` and the new `sample` (after `Try the sample trip`) are the texts of hand-off 4.9, letter for letter; `makeBook("sample")` says `sample`
- [ ] `uikit/next/src/demo/book.ts`: Finish's check list at rest is the sample book's (tick `110 pages, within Generic's 20–120`, `1 photo under 150 ppi` whose `Show` opens pages 107–108, no overflow row); the site and the tiles find the sample book's series through the shelf's hero, not a fixed `salt-water`
- [ ] `#/demo` never starts in a state the scenarios make (Spec 4): the session's book is the stage tables' book at rest
- [ ] Check 5 (Spec 5.5) in `e2e/kit-next-demo-book-demo.spec.ts`: the facts of Spec 4's table read on each screen of `#/demo` that says them, from one session; the demo-stage specs take the new book's values
- **Browser check:** `e2e/kit-next-demo-book-demo.spec.ts` (one `#/demo` session: the making, Whole book, Spread, Design, Masters, Cover, Finish, Books, Published site)
