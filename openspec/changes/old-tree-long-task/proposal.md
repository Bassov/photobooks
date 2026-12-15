## Proposal

Roadmap: `docs/roadmap/P5/old-tree-long-task.md` (scope / Done when SoT). Success: `/` boots the welcome screen with no tree task of 50 ms or more.

### Scope out

- The Polka tree, the site viewer; single third-party or core modules' load tasks (not split further).

### Delta / Risk

- `vite.config.ts` preload hook: source cannot name hashed chunks.
- CSS order: the build fails if a slice pulls CSS.
