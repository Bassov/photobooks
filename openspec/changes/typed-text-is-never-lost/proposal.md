## Proposal

Task: typed-text-is-never-lost — Bug, loses work: a caption typed without Enter is lost on reload (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- The old editor (`src/editor/*` inspector and canvas overlay): its fields already write per change or through `textEditStore`'s leave flush.
- The library list's rename (`BooksScreen`): it writes the library, not an open book.

### Delta / Risk

- One shared store (`src/editor/typingDraft.ts`) owns waiting text; risk: a write mid-typing re-renders a field that resets its draft from the book (the master name) — guarded and unit-tested.
