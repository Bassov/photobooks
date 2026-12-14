## Proposal

Roadmap: `docs/roadmap/P5/polka-start-books.md`; UI ref `uikit#/feature/recents-home`; Spec `rd-prod-w1` §2, §6.

### Scope out

- B12 `New book…` (P07b: off until then); sample line (P08b).
- L14 ui-scale: dropped by D8.

### Delta / Risk

- e2e: empty (A02), happy, interact, scroll (only `.po-books-scroll` scrolls; no page H/V scroll).
- Security: no new surface; session folder commands and derived-cache cover URLs reused.
