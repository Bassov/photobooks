## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-plan.md`. Spec: `rd-prod-w2` §3 K3.

### Scope out

- Door lines in `src/polka/kitBook.ts` (pinned by `BOOK_MODULES`).
- Moving `rowFor` (reads demo layouts); `Plan` takes `shuffleOff`.
- Single-page cells (KS3), product wiring (P11b).

### Delta / Risk

- No DOM or pixel change (kit flatplan e2e unedited); spread cells stay memoized per unchanged spread (R68).
