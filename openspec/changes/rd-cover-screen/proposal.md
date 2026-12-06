## Proposal

Roadmap: `docs/roadmap/P5/rd-cover-screen.md` (scope / Done when / Browser). UI ref: Designer spec `rd-cover` §4.1, §6 C2.

### Scope out

- Cover bar (C3), text places (C5, C6), photo (C7), endpapers (C9), Book settings (C11, C14).
- Interface size (D8); `src/**`, `uikit/src/**`, rd-book's `BookDemo`.

### Delta / Risk

- UI: no page scroll; only the table resizes the set. Skill `ui-review` before push.
- The open hook is a context: rd-book's scenarios provide none, so their cells are unchanged.
