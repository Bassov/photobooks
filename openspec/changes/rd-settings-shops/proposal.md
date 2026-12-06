## Proposal

Roadmap: `docs/roadmap/P5/rd-settings-shops.md`. UI ref: `uikit#/feature/settings-print-shops`.

### Scope out

- T5 (menu, Rename, Delete, wrong values, `IconButton` 28), T2 `useKept`; `uikit/src/**`, `src/**`, `ui/**`.

### Delta / Risk

- T1's slot renders nothing for Print shops: minimal wiring in T2's `SettingsDemo.tsx`, named in the PR body; the page turns built, so T1's screen-list pin moves.
- No page-level scroll; only `.pk-set-scroll` scrolls.
