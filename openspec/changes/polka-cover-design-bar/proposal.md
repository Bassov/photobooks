## Proposal

Roadmap: `docs/roadmap/P5/polka-cover-design-bar.md` (scope / Done when / Browser SoT). UI ref
`uikit#/feature/cover-editor`.

### Scope out

- Core, editor history, kit, doors, check files: gaps go in the PR body.
- Endpaper tint (P36), shelf book (P46), tile / Finish faces (P35c).

### Delta / Risk

- Risk: `bookHistory` coalesces back-to-back same-group picks, so two design picks undo together; `src/editor/**`
  is off limits, so this goes in the PR body. No scrollport in scope.
