## Proposal

Roadmap: `docs/roadmap/P5/craft-flag-stores-c.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- `src/editor/flagStore.ts` and its test (use only); part 2's modules; `projectSession.ts`.
- `importProgressStore.ts`: excluded (design Decision 6).

### Delta / Risk

- Test-only reset seams of `editorToolStore`, `leftPanelTabStore`, `editorGesture` now notify on a change (helper `reset`), as the item allows.
