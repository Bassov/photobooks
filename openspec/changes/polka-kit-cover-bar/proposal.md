## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-cover-bar.md` (scope / Done when / Browser / Perf SoT). Spec: rd-prod-w5 §3 KC3.

### Scope out

- Door lines in `src/polka/kitCover.ts` (T1 limit); they go in the PR body.
- KC4 (Endpaper, BookSettings); any product mount of the bar (P34a).

### Delta / Risk

- Kit-only refactor; default props change no element, class, attribute or CSS value. Risk: a missed default moves the bar's markup; the wrapper-vs-View markup test and the unedited `kit-next-cover-*` specs lock it.
