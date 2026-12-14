## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-site-files.md` (scope / Done when / Browser / Perf SoT); Designer Spec rd-prod-w8 §3 KH1.

### Scope out

- Door lines `book3d`, `engine` in `src/shelf/kit.ts`: they need `SHELF_MODULES` (`check-polka-tree.mjs`) and `src/shelf/kit.test.ts` edits; KD0 holds those files. Listed in the PR for the next item.
- No `uikit/` outside `shelf/**`; no e2e or baseline edit.

### Delta / Risk

- No pixel change: no kit or sample photo has 3840 without 1600, so `photoUrl` asks the same files; the face vars resolve to the same tokens.
