## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-bar.md` (scope / Done when; Designer Spec `rd-prod-w2` §3 K1, §12).

### Scope out

- Door lines in `src/polka/kitFrame.ts`: the door's lines are pinned by `FRAME_MODULES` in
  `scripts/check-polka-tree.mjs`, off limits in this lane; the PR body names the lines to add.
- `exactOptionalPropertyTypes` fixes in parts `TopBarView` imports but this item does not change (`BackButton`,
  `FinishButton`, `SavingWord`, `HistoryButton`, `useFrameNarrow`): listed in the PR body.

### Delta / Risk

- No rendered element, class, attribute or CSS changes; risk is a behaviour drift in the split (focus return, Skip,
  joins), held by the unchanged kit e2e specs and the new unit tests.
