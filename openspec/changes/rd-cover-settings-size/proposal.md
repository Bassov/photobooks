## Proposal

Roadmap: `docs/roadmap/P5/rd-cover-settings-size.md` (Designer spec `rd-cover` §3, §4.7, §6 C12).

### Scope out

- Pages, `Start at`'s line, the shop list and warnings: C13, C14.
- `ui/**`, `frame/TopBar/**`, `book/**`, `pages/rd-cover.ts` untouched.

### Delta / Risk

- The `Select` makes its list as wide as the field; the 232 list needs a `SizeList` rule scoped by `:has()`.
