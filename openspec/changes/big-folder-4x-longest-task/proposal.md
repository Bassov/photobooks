## Proposal

Task: big-folder-4x-longest-task — On a slow computer, reading 8,333 photos leaves no main-thread task over 150 ms (scope / Done when / Perf SoT: `.cache/agent/task.md`).

### Scope out

- `e2e/polka-big-folder.spec.ts`, every limit, budget and check; no dependency patch (React Aria's per-row `aria-rowindex` scan stays).
- No look, row, tile or a11y change; no new spec requirement (read beat and publish cadence are internal).

### Delta / Risk

- Fewer, smaller read tasks: walk portions listed in slices, a longer beat for big galleries, a save's settle no longer re-renders the tray at once, the read's end no longer re-renders the strip urgently, no editor-wide layout read on mount in `useFrameNarrow`.
