## Proposal

Roadmap: `docs/roadmap/P5/polka-master-guides.md` (SoT); UI ref kit `master-items`; Spec `rd-prod-w4` §8 P33c.

### Scope out

- P33b's guide rows, Shift F10 on a guide, new keys; no edit of P32a's lane, `uikit/**`, `design/menu/**`,
  `useGuides.ts`.

### Delta / Risk

- e2e: empty (no master guide, no menu), happy (Override / Hide, Undo), interact (locked, Ctrl Shift, ruler, hidden).
- The capture press stops the event beside P33a's `useCopyPress`.
