## Proposal

Task: polka-open-tab (scope / Done when / Browser check: `.cache/agent/task.md`).

### Scope out

- No kit edits: the manual Reload is the kit `Toast` via Polka's `say()`.
- Old interface and `src/App.tsx` unchanged (old tree already titles its tab).
- Finish's lazy `startPrint` gets only the window-level save + reload.

### Delta / Risk

- The second failure's `Reload` is hit-probed in e2e (paint, not only DOM).
